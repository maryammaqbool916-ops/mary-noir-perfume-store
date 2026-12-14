import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  SEED_BRANDS,
  SEED_PRODUCTS,
  SEED_PROMOTIONS,
  SEED_SITE_CONTENT,
} from '../data/seedCatalog';
import { getEffectivePrice } from '../lib/formatters';
import type {
  Brand,
  CartItem,
  CustomerProfile,
  Product,
  SiteContent,
} from '../types/store';

interface ToastState {
  id: number;
  message: string;
  tone: 'neutral' | 'success' | 'error';
}

interface StoreContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  profile: CustomerProfile | null;
  brands: Brand[];
  products: Product[];
  siteContent: SiteContent;
  catalogLoading: boolean;
  usingSeedFallback: boolean;
  cart: CartItem[];
  cartCount: number;
  cartSubtotalPkr: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  toast: ToastState | null;
  showToast: (message: string, tone?: 'neutral' | 'success' | 'error') => void;
  signInWithGoogle: () => Promise<User | null>;
  signOutUser: () => Promise<void>;
  refreshCatalog: () => Promise<void>;
  seedDatabaseFromCatalog: () => Promise<void>;
  addToCart: (product: Product, quantity?: number, openDrawer?: boolean) => void;
  updateCartQty: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  saveProfile: (updates: { fullName: string; mobileNumber?: string; defaultCity?: string }) => Promise<void>;
}

const CART_STORAGE_KEY = 'mary_noir_cart_v1';

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

function readStoredCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);

  const [brands, setBrands] = useState<Brand[]>(SEED_BRANDS);
  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [siteContent, setSiteContent] = useState<SiteContent>(SEED_SITE_CONTENT);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [usingSeedFallback, setUsingSeedFallback] = useState(true);

  const [cart, setCart] = useState<CartItem[]>(readStoredCart);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback(
    (message: string, tone: 'neutral' | 'success' | 'error' = 'neutral') => {
      setToast({ id: Date.now(), message, tone });
    },
    [],
  );

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const [brandsSnap, productsSnap, siteSnap] = await Promise.all([
        getDocs(query(collection(db, 'brands'), orderBy('sortOrder', 'asc'), limit(60))),
        getDocs(query(collection(db, 'products'), limit(150))),
        getDoc(doc(db, 'siteContent', 'main')),
      ]);

      const fetchedBrands = brandsSnap.docs.map((d) => d.data() as Brand);
      const fetchedProducts = productsSnap.docs.map((d) => d.data() as Product);

      if (fetchedBrands.length > 0 && fetchedProducts.length > 0) {
        setBrands(fetchedBrands);
        setProducts(fetchedProducts);
        setUsingSeedFallback(false);
      } else {
        setBrands(SEED_BRANDS);
        setProducts(SEED_PRODUCTS);
        setUsingSeedFallback(true);
      }

      if (siteSnap.exists()) {
        setSiteContent(siteSnap.data() as SiteContent);
      } else {
        setSiteContent(SEED_SITE_CONTENT);
      }
    } catch (error) {
      console.error('Catalogue fetch fallback:', error);
      setBrands(SEED_BRANDS);
      setProducts(SEED_PRODUCTS);
      setSiteContent(SEED_SITE_CONTENT);
      setUsingSeedFallback(true);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  const seedDatabaseFromCatalog = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const batch = writeBatch(db);
      for (const brand of SEED_BRANDS) {
        batch.set(doc(db, 'brands', brand.id), {
          ...brand,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const product of SEED_PRODUCTS) {
        batch.set(doc(db, 'products', product.id), {
          ...product,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const promo of SEED_PROMOTIONS) {
        batch.set(doc(db, 'promotions', promo.id), {
          ...promo,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, 'siteContent', 'main'), {
        ...SEED_SITE_CONTENT,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      await refreshCatalog();
      showToast('Catalogue, brands, promotions, and policies synced to Firestore.', 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'brands/products/siteContent');
    }
  }, [refreshCatalog, showToast]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setIsAdmin(false);
        setProfile(null);
        setAuthReady(true);
        return;
      }

      let adminStatus =
        firebaseUser.emailVerified &&
        firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

      if (!adminStatus && firebaseUser.emailVerified) {
        try {
          const adminDoc = await getDoc(doc(db, 'admins', firebaseUser.uid));
          if (adminDoc.exists()) {
            adminStatus = true;
          }
        } catch {
          adminStatus = false;
        }
      }
      setIsAdmin(adminStatus);

      try {
        const userRef = doc(db, 'users', firebaseUser.uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          setProfile(userSnap.data() as CustomerProfile);
        } else if (firebaseUser.emailVerified && firebaseUser.email) {
          const newProfile: CustomerProfile = {
            uid: firebaseUser.uid,
            fullName: firebaseUser.displayName || firebaseUser.email.split('@')[0],
            email: firebaseUser.email,
            mobileNumber: '',
            defaultCity: 'Karachi',
          };
          await setDoc(userRef, {
            ...newProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setProfile(newProfile);
        }
      } catch (error) {
        console.error('Profile sync issue:', error);
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      showToast(`Signed in as ${result.user.displayName || result.user.email}`, 'success');
      return result.user;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Sign-in cancelled';
      showToast(message, 'error');
      return null;
    }
  }, [showToast]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setIsAdmin(false);
    showToast('Signed out securely.', 'neutral');
  }, [showToast]);

  const saveProfile = useCallback(
    async (updates: { fullName: string; mobileNumber?: string; defaultCity?: string }) => {
      if (!user) return;
      const path = `users/${user.uid}`;
      try {
        await setDoc(
          doc(db, 'users', user.uid),
          {
            uid: user.uid,
            email: user.email || '',
            fullName: updates.fullName.trim(),
            mobileNumber: (updates.mobileNumber || '').trim(),
            defaultCity: (updates.defaultCity || 'Karachi').trim(),
            createdAt: profile?.createdAt || serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
        setProfile((prev) => ({
          uid: user.uid,
          email: user.email || prev?.email || '',
          fullName: updates.fullName.trim(),
          mobileNumber: (updates.mobileNumber || '').trim(),
          defaultCity: (updates.defaultCity || 'Karachi').trim(),
          createdAt: prev?.createdAt,
        }));
        showToast('Profile saved.', 'success');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [profile?.createdAt, showToast, user],
  );

  const addToCart = useCallback(
    (product: Product, quantity = 1, openDrawer = true) => {
      if (product.stockQuantity <= 0 || product.archived) {
        showToast('This fragrance is currently out of stock.', 'error');
        return;
      }
      const unitPricePkr = getEffectivePrice(product.pricePkr, product.salePricePkr);
      setCart((prev) => {
        const existingIndex = prev.findIndex((item) => item.productId === product.id);
        if (existingIndex >= 0) {
          const next = [...prev];
          const updatedQty = Math.min(
            product.stockQuantity,
            next[existingIndex].quantity + quantity,
          );
          next[existingIndex] = {
            ...next[existingIndex],
            unitPricePkr,
            maxStock: product.stockQuantity,
            quantity: updatedQty,
          };
          return next;
        }
        return [
          ...prev,
          {
            productId: product.id,
            sku: product.sku,
            name: product.name,
            slug: product.slug,
            brandName: product.brandName,
            sizeMl: product.sizeMl,
            concentration: product.concentration,
            unitPricePkr,
            quantity: Math.min(quantity, product.stockQuantity),
            image: product.images[0] || '',
            maxStock: product.stockQuantity,
          },
        ];
      });
      showToast(`Added ${product.name} to your bag.`, 'success');
      if (openDrawer) setIsCartOpen(true);
    },
    [showToast],
  );

  const updateCartQty = useCallback((productId: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((item) => item.productId !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId
          ? { ...item, quantity: Math.min(item.maxStock, quantity) }
          : item,
      ),
    );
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const cartCount = useMemo(
    () => cart.reduce((acc, item) => acc + item.quantity, 0),
    [cart],
  );

  const cartSubtotalPkr = useMemo(
    () => cart.reduce((acc, item) => acc + item.unitPricePkr * item.quantity, 0),
    [cart],
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      user,
      authReady,
      isAdmin,
      profile,
      brands,
      products,
      siteContent,
      catalogLoading,
      usingSeedFallback,
      cart,
      cartCount,
      cartSubtotalPkr,
      isCartOpen,
      setIsCartOpen,
      toast,
      showToast,
      signInWithGoogle,
      signOutUser,
      refreshCatalog,
      seedDatabaseFromCatalog,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      saveProfile,
    }),
    [
      user,
      authReady,
      isAdmin,
      profile,
      brands,
      products,
      siteContent,
      catalogLoading,
      usingSeedFallback,
      cart,
      cartCount,
      cartSubtotalPkr,
      isCartOpen,
      toast,
      showToast,
      signInWithGoogle,
      signOutUser,
      refreshCatalog,
      seedDatabaseFromCatalog,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      saveProfile,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
