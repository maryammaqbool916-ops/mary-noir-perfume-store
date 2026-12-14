import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  AlertTriangle,
  Archive,
  Check,
  Database,
  Edit3,
  Plus,
  Printer,
  Shield,
  Trash2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  formatPkr,
  formatTimestamp,
  generateId,
  sanitizeId,
  setPageTitle,
  slugify,
} from '../lib/formatters';
import {
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  type AdminLog,
  type Brand,
  type ContactInquiry,
  type CustomerProfile,
  type FragranceCategory,
  type Order,
  type OrderStatus,
  type PaymentRecord,
  type PaymentStatus,
  type Product,
  type Promotion,
  type SiteContent,
} from '../types/store';

type AdminTab =
  | 'overview'
  | 'products'
  | 'brands'
  | 'orders'
  | 'customers'
  | 'payments'
  | 'promotions'
  | 'content';

const STUDIO_IMAGE_OPTIONS = [
  {
    label: 'Midnight Obsidian Bottle',
    url: '/src/assets/images/perfume_obsidian_oud_1797239964631.jpg',
  },
  {
    label: 'Amber Crystal Bottle',
    url: '/src/assets/images/perfume_amber_crystal_1797239965557.jpg',
  },
  {
    label: 'Botanical Gold Bottle',
    url: '/src/assets/images/perfume_botanical_gold_1797239965110.jpg',
  },
  {
    label: 'Cobalt Marine Bottle',
    url: '/src/assets/images/perfume_cobalt_marine_1797239966224.jpg',
  },
];

export function AdminDashboardPage() {
  const {
    user,
    authReady,
    isAdmin,
    brands,
    products,
    siteContent,
    usingSeedFallback,
    refreshCatalog,
    seedDatabaseFromCatalog,
    signInWithGoogle,
    showToast,
  } = useStore();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [adminLogs, setAdminLogs] = useState<AdminLog[]>([]);
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [loadingAdminData, setLoadingAdminData] = useState(false);

  // Order management state
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderStatusDraft, setOrderStatusDraft] = useState<OrderStatus>('New / Pending');
  const [courierNameDraft, setCourierNameDraft] = useState('');
  const [courierRefDraft, setCourierRefDraft] = useState('');
  const [cancelReasonDraft, setCancelReasonDraft] = useState('');
  const [deductStockOnConfirm, setDeductStockOnConfirm] = useState(true);

  // Customer filter state
  const [selectedCustomerUid, setSelectedCustomerUid] = useState<string | null>(null);

  // Product editor state
  const [productSearch, setProductSearch] = useState('');
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);

  // Brand editor state
  const [editingBrand, setEditingBrand] = useState<Partial<Brand> | null>(null);

  // Promotion editor state
  const [editingPromo, setEditingPromo] = useState<Partial<Promotion> | null>(null);

  // Payment verification note draft
  const [paymentNotes, setPaymentNotes] = useState<Record<string, string>>({});

  // Site Content draft
  const [contentDraft, setContentDraft] = useState<SiteContent>(siteContent);

  useEffect(() => {
    setPageTitle('Admin Dashboard');
  }, []);

  useEffect(() => {
    setContentDraft(siteContent);
  }, [siteContent]);

  const logAdminAction = useCallback(
    async (action: string, targetCollection: string, targetId: string, summary: string) => {
      if (!user) return;
      const logId = generateId('log');
      try {
        await setDoc(doc(db, 'adminLogs', logId), {
          id: logId,
          adminUid: user.uid,
          adminEmail: user.email || '',
          action,
          targetCollection,
          targetId,
          summary: summary.slice(0, 380),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        console.error('Audit log error:', err);
      }
    },
    [user],
  );

  const loadAdminWorkspace = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingAdminData(true);
    try {
      const [ordersSnap, usersSnap, paySnap, promoSnap, logsSnap, inqSnap] =
        await Promise.all([
          getDocs(query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(100))),
          getDocs(query(collection(db, 'users'), limit(100))),
          getDocs(query(collection(db, 'payments'), orderBy('createdAt', 'desc'), limit(100))),
          getDocs(query(collection(db, 'promotions'), limit(50))),
          getDocs(query(collection(db, 'adminLogs'), orderBy('createdAt', 'desc'), limit(30))),
          getDocs(query(collection(db, 'contactInquiries'), orderBy('createdAt', 'desc'), limit(40))),
        ]);

      setOrders(ordersSnap.docs.map((d) => d.data() as Order));
      setCustomers(usersSnap.docs.map((d) => d.data() as CustomerProfile));
      setPayments(paySnap.docs.map((d) => d.data() as PaymentRecord));
      setPromotions(promoSnap.docs.map((d) => d.data() as Promotion));
      setAdminLogs(logsSnap.docs.map((d) => d.data() as AdminLog));
      setInquiries(inqSnap.docs.map((d) => d.data() as ContactInquiry));
    } catch (error) {
      console.error('Admin load error:', error);
    } finally {
      setLoadingAdminData(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (authReady && isAdmin) {
      void loadAdminWorkspace();
    }
  }, [authReady, isAdmin, loadAdminWorkspace]);

  const lowStockProducts = useMemo(
    () => products.filter((p) => !p.archived && p.stockQuantity <= 5),
    [products],
  );

  const metrics = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'Cancelled');
    const revenue = validOrders.reduce((sum, o) => sum + (o.totalPkr || 0), 0);
    const pendingOrders = orders.filter(
      (o) => o.status === 'New / Pending' || o.status === 'Confirmed',
    ).length;
    const paidOrders = orders.filter((o) => o.paymentStatus === 'Paid').length;
    return {
      orderCount: orders.length,
      revenue,
      pendingOrders,
      paidOrders,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
      if (selectedCustomerUid && o.customerUid !== selectedCustomerUid) return false;
      if (q) {
        const hay = `${o.orderNumber} ${o.customerName} ${o.mobileNumber} ${o.city}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orderSearch, orderStatusFilter, orders, selectedCustomerUid]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) =>
      `${p.name} ${p.brandName} ${p.sku} ${p.category}`.toLowerCase().includes(q),
    );
  }, [productSearch, products]);

  const ensureFirestoreSeeded = async () => {
    if (usingSeedFallback) {
      await seedDatabaseFromCatalog();
    }
  };

  // --- Product Handlers ---
  const openNewProductForm = () => {
    const defaultBrand = brands[0];
    setEditingProduct({
      id: '',
      sku: `MN-${Math.floor(1000 + Math.random() * 9000)}`,
      name: '',
      slug: '',
      brandId: defaultBrand?.id || '',
      brandName: defaultBrand?.name || '',
      category: 'Unisex',
      fragranceFamily: 'Woody Aromatic',
      concentration: 'Eau de Parfum',
      sizeMl: 100,
      pricePkr: 45000,
      salePricePkr: 0,
      stockQuantity: 10,
      shortDescription: 'Refined luxury fragrance curated with verified batch seals.',
      fullDescription:
        'Curated international fragrance composition housed in sealed original packaging.',
      notesTop: '',
      notesHeart: '',
      notesBase: '',
      images: [STUDIO_IMAGE_OPTIONS[0].url],
      tags: [],
      featured: false,
      bestSeller: false,
      newArrival: true,
      giftWorthy: true,
      archived: false,
      authenticityNote:
        'Independently sourced via verified luxury distributors with intact batch code and cellophane seal. MARY NOIR is an independent curator.',
      condition: 'Brand New · Factory Sealed Batch',
      returnEligibility: '14-day return on unopened, factory-sealed packaging.',
      popularityScore: 80,
    });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    await ensureFirestoreSeeded();

    const selectedBrand = brands.find((b) => b.id === editingProduct.brandId);
    if (!selectedBrand) {
      showToast('Please select a valid fragrance house.', 'error');
      return;
    }

    const name = (editingProduct.name || '').trim();
    const slug = slugify(editingProduct.slug || name);
    const id = sanitizeId(editingProduct.id || slug || generateId('prod'));

    const payload: Product = {
      id,
      sku: (editingProduct.sku || `MN-${id.slice(0, 6).toUpperCase()}`).trim(),
      name,
      slug,
      brandId: selectedBrand.id,
      brandName: selectedBrand.name,
      category: (editingProduct.category || 'Unisex') as FragranceCategory,
      fragranceFamily: (editingProduct.fragranceFamily || 'Woody Aromatic').trim(),
      concentration: (editingProduct.concentration || 'Eau de Parfum').trim(),
      sizeMl: Number(editingProduct.sizeMl) || 100,
      pricePkr: Number(editingProduct.pricePkr) || 1000,
      salePricePkr: Number(editingProduct.salePricePkr) || 0,
      stockQuantity: Math.max(0, Number(editingProduct.stockQuantity) || 0),
      shortDescription: (editingProduct.shortDescription || '').trim(),
      fullDescription: (editingProduct.fullDescription || '').trim(),
      notesTop: (editingProduct.notesTop || '').trim(),
      notesHeart: (editingProduct.notesHeart || '').trim(),
      notesBase: (editingProduct.notesBase || '').trim(),
      images:
        editingProduct.images && editingProduct.images.length > 0
          ? editingProduct.images
          : [STUDIO_IMAGE_OPTIONS[0].url],
      tags: editingProduct.tags || [],
      featured: Boolean(editingProduct.featured),
      bestSeller: Boolean(editingProduct.bestSeller),
      newArrival: Boolean(editingProduct.newArrival),
      giftWorthy: Boolean(editingProduct.giftWorthy),
      archived: Boolean(editingProduct.archived),
      authenticityNote: (editingProduct.authenticityNote || '').trim(),
      condition: (editingProduct.condition || 'Brand New · Factory Sealed Batch').trim(),
      returnEligibility: (editingProduct.returnEligibility || '').trim(),
      popularityScore: Number(editingProduct.popularityScore) || 80,
    };

    try {
      await setDoc(doc(db, 'products', id), {
        ...payload,
        createdAt: editingProduct.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logAdminAction(
        editingProduct.id ? 'UPDATE_PRODUCT' : 'CREATE_PRODUCT',
        'products',
        id,
        `${payload.brandName} ${payload.name} (${payload.sizeMl}ml, stock: ${payload.stockQuantity})`,
      );
      setEditingProduct(null);
      await refreshCatalog();
      await loadAdminWorkspace();
      showToast('Product saved.', 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `products/${id}`);
    }
  };

  const handleAdjustStock = async (product: Product, delta: number) => {
    await ensureFirestoreSeeded();
    const nextStock = Math.max(0, product.stockQuantity + delta);
    try {
      await updateDoc(doc(db, 'products', product.id), {
        stockQuantity: nextStock,
        updatedAt: serverTimestamp(),
      });
      await logAdminAction(
        'ADJUST_STOCK',
        'products',
        product.id,
        `Adjusted ${product.name} stock from ${product.stockQuantity} to ${nextStock}`,
      );
      await refreshCatalog();
      showToast(`${product.name} stock updated to ${nextStock}.`, 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `products/${product.id}`);
    }
  };

  const handleToggleArchive = async (product: Product) => {
    await ensureFirestoreSeeded();
    try {
      await updateDoc(doc(db, 'products', product.id), {
        archived: !product.archived,
        updatedAt: serverTimestamp(),
      });
      await logAdminAction(
        product.archived ? 'UNARCHIVE_PRODUCT' : 'ARCHIVE_PRODUCT',
        'products',
        product.id,
        `${product.archived ? 'Restored' : 'Archived'} ${product.name}`,
      );
      await refreshCatalog();
      showToast(product.archived ? 'Product restored.' : 'Product archived.', 'neutral');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `products/${product.id}`);
    }
  };

  // --- Brand Handlers ---
  const handleSaveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBrand) return;
    await ensureFirestoreSeeded();

    const name = (editingBrand.name || '').trim();
    const slug = slugify(editingBrand.slug || name);
    const id = sanitizeId(editingBrand.id || slug);

    const payload: Brand = {
      id,
      name,
      slug,
      originCountry: (editingBrand.originCountry || 'France').trim(),
      foundedYear: (editingBrand.foundedYear || '').trim(),
      summary: (editingBrand.summary || '').trim(),
      description: (editingBrand.description || '').trim(),
      featured: Boolean(editingBrand.featured),
      sortOrder: Number(editingBrand.sortOrder) || brands.length + 1,
      active: editingBrand.active !== false,
    };

    try {
      await setDoc(doc(db, 'brands', id), {
        ...payload,
        createdAt: editingBrand.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logAdminAction('SAVE_BRAND', 'brands', id, `Saved brand ${payload.name}`);
      setEditingBrand(null);
      await refreshCatalog();
      showToast('Brand saved.', 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `brands/${id}`);
    }
  };

  // --- Order Handlers ---
  const openOrderDetail = (order: Order) => {
    setSelectedOrder(order);
    setOrderStatusDraft(order.status);
    setCourierNameDraft(order.courierName || 'TCS / Leopards Insured');
    setCourierRefDraft(order.courierTrackingRef || '');
    setCancelReasonDraft(order.cancellationReason || '');
  };

  const handleUpdateOrderStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;

    const nowIso = new Date().toISOString();
    const nextHistory = [
      ...selectedOrder.statusHistory,
      {
        status: orderStatusDraft,
        note:
          orderStatusDraft === 'Cancelled' && cancelReasonDraft.trim()
            ? `Cancelled: ${cancelReasonDraft.trim()}`
            : courierRefDraft.trim() && orderStatusDraft === 'Shipped'
              ? `Dispatched via ${courierNameDraft.trim() || 'Courier'} (${courierRefDraft.trim()})`
              : `Status updated to ${orderStatusDraft} by Admin.`,
        timestampIso: nowIso,
        actor: user?.email || 'Admin',
      },
    ].slice(-20);

    try {
      const batch = writeBatch(db);
      const orderUpdates: Record<string, unknown> = {
        status: orderStatusDraft,
        statusHistory: nextHistory,
        updatedAt: serverTimestamp(),
      };
      const publicUpdates: Record<string, unknown> = {
        status: orderStatusDraft,
        statusHistory: nextHistory,
        updatedAt: serverTimestamp(),
      };

      if (courierNameDraft.trim()) {
        orderUpdates.courierName = courierNameDraft.trim();
        publicUpdates.courierName = courierNameDraft.trim();
      }
      if (courierRefDraft.trim()) {
        orderUpdates.courierTrackingRef = courierRefDraft.trim();
        publicUpdates.courierTrackingRef = courierRefDraft.trim();
      }
      if (cancelReasonDraft.trim()) {
        orderUpdates.cancellationReason = cancelReasonDraft.trim();
      }

      batch.update(doc(db, 'orders', selectedOrder.id), orderUpdates);
      batch.update(doc(db, 'orderStatuses', selectedOrder.orderNumber), publicUpdates);

      // Optional stock deduction when transitioning from New / Pending to Confirmed
      if (
        deductStockOnConfirm &&
        selectedOrder.status === 'New / Pending' &&
        (orderStatusDraft === 'Confirmed' || orderStatusDraft === 'Processing') &&
        !usingSeedFallback
      ) {
        for (const item of selectedOrder.items) {
          const prod = products.find((p) => p.id === item.productId);
          if (prod) {
            const newQty = Math.max(0, prod.stockQuantity - item.quantity);
            batch.update(doc(db, 'products', prod.id), {
              stockQuantity: newQty,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }

      await batch.commit();
      await logAdminAction(
        'UPDATE_ORDER_STATUS',
        'orders',
        selectedOrder.id,
        `Order ${selectedOrder.orderNumber} -> ${orderStatusDraft}`,
      );
      setSelectedOrder(null);
      await loadAdminWorkspace();
      await refreshCatalog();
      showToast(`Order ${selectedOrder.orderNumber} updated to ${orderStatusDraft}.`, 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${selectedOrder.id}`);
    }
  };

  // --- Payment Verification Handlers ---
  const handleUpdatePaymentStatus = async (
    payment: PaymentRecord,
    newStatus: PaymentStatus,
  ) => {
    const note = (paymentNotes[payment.id] ?? payment.verificationNote ?? '').trim();
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'payments', payment.id), {
        status: newStatus,
        ...(note ? { verificationNote: note } : {}),
        verifiedByUid: user?.uid || '',
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'orders', payment.orderId), {
        paymentStatus: newStatus,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'orderStatuses', payment.orderNumber), {
        paymentStatus: newStatus,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      await logAdminAction(
        'VERIFY_PAYMENT',
        'payments',
        payment.id,
        `Order ${payment.orderNumber} payment marked ${newStatus}`,
      );
      await loadAdminWorkspace();
      showToast(`Payment for ${payment.orderNumber} marked ${newStatus}.`, 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `payments/${payment.id}`);
    }
  };

  // --- Promotion Handlers ---
  const handleSavePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPromo) return;
    const code = (editingPromo.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (code.length < 2) {
      showToast('Promo code must be at least 2 alphanumeric characters.', 'error');
      return;
    }
    const payload: Promotion = {
      id: code,
      code,
      description: (editingPromo.description || '').trim(),
      discountType: editingPromo.discountType || 'percentage',
      discountValue: Number(editingPromo.discountValue) || 10,
      minOrderPkr: Number(editingPromo.minOrderPkr) || 0,
      maxUses: Math.max(1, Number(editingPromo.maxUses) || 100),
      usedCount: Number(editingPromo.usedCount) || 0,
      validFrom: editingPromo.validFrom || '2026-01-01',
      validUntil: editingPromo.validUntil || '2027-12-31',
      active: editingPromo.active !== false,
    };

    try {
      await setDoc(doc(db, 'promotions', code), {
        ...payload,
        createdAt: editingPromo.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logAdminAction('SAVE_PROMO', 'promotions', code, `Saved promo code ${code}`);
      setEditingPromo(null);
      await loadAdminWorkspace();
      showToast(`Promo code ${code} saved.`, 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `promotions/${code}`);
    }
  };

  const handleDeletePromo = async (code: string) => {
    try {
      await deleteDoc(doc(db, 'promotions', code));
      await logAdminAction('DELETE_PROMO', 'promotions', code, `Deleted promo ${code}`);
      await loadAdminWorkspace();
      showToast(`Promo ${code} deleted.`, 'neutral');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `promotions/${code}`);
    }
  };

  // --- Site Content Handlers ---
  const handleSaveContent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await setDoc(doc(db, 'siteContent', 'main'), {
        ...contentDraft,
        id: 'main',
        updatedAt: serverTimestamp(),
      });
      await logAdminAction('UPDATE_CONTENT', 'siteContent', 'main', 'Updated storefront banners, policies, and delivery config');
      await refreshCatalog();
      showToast('Storefront content & policies published.', 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'siteContent/main');
    }
  };

  const handleResolveInquiry = async (inq: ContactInquiry) => {
    try {
      await updateDoc(doc(db, 'contactInquiries', inq.id), {
        status: inq.status === 'Open' ? 'Resolved' : 'Open',
      });
      await loadAdminWorkspace();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `contactInquiries/${inq.id}`);
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center text-sm text-[#525866]">
        Verifying administrator credentials...
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20">
        <div className="bg-white border border-black/[0.08] p-10 text-center space-y-5">
          <Shield className="w-8 h-8 text-[#9E814B] mx-auto" />
          <h1 className="font-serif text-4xl text-[#101B35]">
            Protected Admin Dashboard
          </h1>
          <p className="text-sm text-[#525866] leading-relaxed">
            {user
              ? `Signed in as ${user.email}. This workspace is restricted to authorised MARY NOIR store administrators.`
              : 'Sign in with an authorised administrator Google account to manage catalogue, stock, payments, and orders.'}
          </p>
          {!user && (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="px-8 py-3.5 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold tracking-wider uppercase hover:bg-[#243B63]"
            >
              Sign In as Administrator
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="no-print bg-[#101B35] text-[#FAF8F4] p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#B89A62]">
            MARY NOIR Operations
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl mt-1">
            Store Admin Console
          </h1>
          <p className="text-xs text-[#FAF8F4]/70 mt-1">
            Signed in as {user.email}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {usingSeedFallback && (
            <button
              type="button"
              onClick={() => void seedDatabaseFromCatalog()}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#B89A62] text-[#101B35] text-xs font-semibold hover:bg-[#C9AE79]"
            >
              <Database className="w-4 h-4" />
              <span>Publish Initial Catalogue to Firestore</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadAdminWorkspace()}
            className="px-4 py-2.5 border border-white/20 text-xs font-medium hover:bg-white/10"
          >
            {loadingAdminData ? 'Refreshing...' : 'Refresh Data'}
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <nav
        aria-label="Admin sections"
        className="no-print flex overflow-x-auto border-b border-black/10 gap-6 pb-0"
      >
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'products', label: `Products (${products.length})` },
          { id: 'brands', label: `Brands (${brands.length})` },
          { id: 'orders', label: `Orders (${orders.length})` },
          { id: 'customers', label: `Customers (${customers.length})` },
          { id: 'payments', label: `Payments (${payments.length})` },
          { id: 'promotions', label: `Promotions (${promotions.length})` },
          { id: 'content', label: 'Content & Inquiries' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as AdminTab)}
            className={`pb-3 text-xs sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              tab === item.id
                ? 'border-[#101B35] text-[#101B35]'
                : 'border-transparent text-[#525866] hover:text-[#101B35]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* 1. OVERVIEW TAB */}
      {tab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white border border-black/[0.08] p-6 space-y-1">
              <p className="text-xs uppercase tracking-[0.12em] text-[#525866]">Total Orders</p>
              <p className="font-serif text-4xl text-[#101B35] tabular-nums">
                {metrics.orderCount}
              </p>
              <p className="text-xs text-[#525866] tabular-nums">
                {metrics.paidOrders} settled payments
              </p>
            </div>

            <div className="bg-white border border-black/[0.08] p-6 space-y-1">
              <p className="text-xs uppercase tracking-[0.12em] text-[#525866]">
                Gross Sales (Excl. Cancelled)
              </p>
              <p className="font-serif text-3xl text-[#101B35] tabular-nums">
                {formatPkr(metrics.revenue)}
              </p>
              <p className="text-xs text-[#525866]">PKR order volume</p>
            </div>

            <div className="bg-white border border-black/[0.08] p-6 space-y-1">
              <p className="text-xs uppercase tracking-[0.12em] text-[#525866]">Pending Fulfilment</p>
              <p className="font-serif text-4xl text-[#9E814B] tabular-nums">
                {metrics.pendingOrders}
              </p>
              <p className="text-xs text-[#525866]">New or awaiting dispatch</p>
            </div>

            <div className="bg-white border border-black/[0.08] p-6 space-y-1">
              <p className="text-xs uppercase tracking-[0.12em] text-[#525866]">Low-Stock Alerts</p>
              <p className="font-serif text-4xl text-[#101B35] tabular-nums">
                {lowStockProducts.length}
              </p>
              <p className="text-xs text-[#525866]">Items at 5 bottles or fewer</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="bg-white border border-black/[0.08] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-2xl text-[#101B35] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#9E814B]" />
                  <span>Low-Stock Alerts</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('products')}
                  className="text-xs font-semibold text-[#243B63] hover:underline"
                >
                  Manage Stock
                </button>
              </div>
              {lowStockProducts.length === 0 ? (
                <p className="text-sm text-[#525866]">All active fragrances have healthy inventory.</p>
              ) : (
                <div className="divide-y divide-black/[0.06] text-xs">
                  {lowStockProducts.map((p) => (
                    <div key={p.id} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-semibold text-[#101B35]">
                          {p.brandName} · {p.name}
                        </p>
                        <p className="text-[#525866] font-mono">{p.sku}</p>
                      </div>
                      <span className="font-semibold text-red-700 tabular-nums">
                        {p.stockQuantity} left
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-black/[0.08] p-6 space-y-4">
              <h2 className="font-serif text-2xl text-[#101B35]">Recent Admin Audit Log</h2>
              {adminLogs.length === 0 ? (
                <p className="text-sm text-[#525866]">No administrative mutations logged yet.</p>
              ) : (
                <div className="divide-y divide-black/[0.06] text-xs max-h-72 overflow-y-auto">
                  {adminLogs.map((log) => (
                    <div key={log.id} className="py-2.5 flex justify-between gap-3">
                      <div>
                        <p className="font-semibold text-[#101B35]">{log.action}</p>
                        <p className="text-[#525866]">{log.summary}</p>
                      </div>
                      <span className="text-[#525866] tabular-nums shrink-0">
                        {formatTimestamp(log.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. PRODUCTS TAB */}
      {tab === 'products' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <input
              type="text"
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              placeholder="Filter products by name, brand, or SKU..."
              className="w-full sm:max-w-sm px-3.5 py-2.5 bg-white border border-black/15 text-sm"
            />
            <button
              type="button"
              onClick={openNewProductForm}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold hover:bg-[#243B63] whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add Fragrance</span>
            </button>
          </div>

          {editingProduct && (
            <form
              onSubmit={handleSaveProduct}
              className="bg-white border border-black/15 p-6 sm:p-8 space-y-5"
            >
              <div className="flex items-center justify-between border-b border-black/10 pb-3">
                <h2 className="font-serif text-2xl text-[#101B35]">
                  {editingProduct.id ? `Edit ${editingProduct.name}` : 'New Fragrance Listing'}
                </h2>
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="text-xs text-[#525866] hover:text-[#101B35]"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Fragrance Name *</label>
                  <input
                    type="text"
                    required
                    value={editingProduct.name || ''}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, name: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Brand *</label>
                  <select
                    value={editingProduct.brandId || ''}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, brandId: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  >
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">SKU *</label>
                  <input
                    type="text"
                    required
                    value={editingProduct.sku || ''}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, sku: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-black/15 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Category</label>
                  <select
                    value={editingProduct.category || 'Unisex'}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        category: e.target.value as FragranceCategory,
                      })
                    }
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  >
                    <option value="Men">Men</option>
                    <option value="Women">Women</option>
                    <option value="Unisex">Unisex</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Size (ml)</label>
                  <input
                    type="number"
                    required
                    min={5}
                    value={editingProduct.sizeMl || 100}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        sizeMl: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Price (PKR)</label>
                  <input
                    type="number"
                    required
                    min={100}
                    value={editingProduct.pricePkr || 0}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        pricePkr: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Sale Price (0 if none)</label>
                  <input
                    type="number"
                    min={0}
                    value={editingProduct.salePricePkr || 0}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        salePricePkr: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Stock Qty</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={editingProduct.stockQuantity ?? 0}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        stockQuantity: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Concentration</label>
                  <input
                    type="text"
                    required
                    value={editingProduct.concentration || ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        concentration: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Fragrance Family</label>
                  <input
                    type="text"
                    required
                    value={editingProduct.fragranceFamily || ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        fragranceFamily: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Studio Image Asset</label>
                  <select
                    value={editingProduct.images?.[0] || STUDIO_IMAGE_OPTIONS[0].url}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        images: [e.target.value],
                      })
                    }
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  >
                    {STUDIO_IMAGE_OPTIONS.map((opt) => (
                      <option key={opt.url} value={opt.url}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Top Notes</label>
                  <input
                    type="text"
                    value={editingProduct.notesTop || ''}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, notesTop: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Heart Notes</label>
                  <input
                    type="text"
                    value={editingProduct.notesHeart || ''}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, notesHeart: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Base Notes</label>
                  <input
                    type="text"
                    value={editingProduct.notesBase || ''}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, notesBase: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Short Description *</label>
                  <input
                    type="text"
                    required
                    minLength={10}
                    value={editingProduct.shortDescription || ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        shortDescription: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Authenticity & Source Disclosure *</label>
                  <input
                    type="text"
                    required
                    minLength={10}
                    value={editingProduct.authenticityNote || ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        authenticityNote: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Full Description *</label>
                <textarea
                  rows={3}
                  required
                  minLength={20}
                  value={editingProduct.fullDescription || ''}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      fullDescription: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border border-black/15 text-sm"
                />
              </div>

              <div className="flex flex-wrap gap-6 text-xs">
                {[
                  { key: 'featured', label: 'Featured' },
                  { key: 'bestSeller', label: 'Best Seller' },
                  { key: 'newArrival', label: 'New Arrival' },
                  { key: 'giftWorthy', label: 'Gift Worthy' },
                ].map((flag) => (
                  <label key={flag.key} className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editingProduct[flag.key as keyof Product])}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          [flag.key]: e.target.checked,
                        })
                      }
                      className="accent-[#101B35]"
                    />
                    <span>{flag.label}</span>
                  </label>
                ))}
              </div>

              <button
                type="submit"
                className="px-6 py-2.5 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold hover:bg-[#243B63]"
              >
                Save Product
              </button>
            </form>
          )}

          <div className="bg-white border border-black/[0.08] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-black/10 bg-[#FAF8F4] text-[#525866] uppercase tracking-[0.1em]">
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">SKU</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Price (PKR)</th>
                  <th className="py-3 px-4">Stock</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06]">
                {filteredProducts.map((p) => (
                  <tr key={p.id} className={p.archived ? 'opacity-50' : ''}>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#101B35]">{p.name}</p>
                      <p className="text-[#525866]">{p.brandName} · {p.sizeMl} ml</p>
                    </td>
                    <td className="py-3 px-4 font-mono">{p.sku}</td>
                    <td className="py-3 px-4">{p.category}</td>
                    <td className="py-3 px-4 tabular-nums">
                      <span className="font-semibold text-[#101B35]">
                        {formatPkr(p.salePricePkr > 0 ? p.salePricePkr : p.pricePkr)}
                      </span>
                      {p.salePricePkr > 0 && (
                        <span className="block text-[11px] text-[#525866] line-through">
                          {formatPkr(p.pricePkr)}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 tabular-nums">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleAdjustStock(p, -1)}
                          className="w-6 h-6 border border-black/15 hover:bg-[#F2EFE9]"
                          aria-label="Decrease stock"
                        >
                          -
                        </button>
                        <span
                          className={`font-semibold w-6 text-center ${
                            p.stockQuantity <= 5 ? 'text-red-700' : 'text-[#101B35]'
                          }`}
                        >
                          {p.stockQuantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleAdjustStock(p, 1)}
                          className="w-6 h-6 border border-black/15 hover:bg-[#F2EFE9]"
                          aria-label="Increase stock"
                        >
                          +
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      {p.archived ? 'Archived' : p.stockQuantity > 0 ? 'Active' : 'Sold Out'}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setEditingProduct(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 border border-black/15 hover:bg-[#F2EFE9]"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleArchive(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 border border-black/15 hover:bg-[#F2EFE9]"
                      >
                        <Archive className="w-3 h-3" />
                        <span>{p.archived ? 'Restore' : 'Archive'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. BRANDS & CATEGORIES TAB */}
      {tab === 'brands' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl text-[#101B35]">
              Fragrance Houses & Categories
            </h2>
            <button
              type="button"
              onClick={() =>
                setEditingBrand({
                  name: '',
                  originCountry: 'France',
                  foundedYear: '',
                  summary: 'Curated international luxury fragrance house.',
                  description:
                    'Luxury perfumery house curated independently with verified batch engravings.',
                  featured: true,
                  sortOrder: brands.length + 1,
                  active: true,
                })
              }
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>Add Brand</span>
            </button>
          </div>

          {editingBrand && (
            <form
              onSubmit={handleSaveBrand}
              className="bg-white border border-black/15 p-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Brand Name *</label>
                  <input
                    type="text"
                    required
                    value={editingBrand.name || ''}
                    onChange={(e) =>
                      setEditingBrand({ ...editingBrand, name: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Origin Country *</label>
                  <input
                    type="text"
                    required
                    value={editingBrand.originCountry || ''}
                    onChange={(e) =>
                      setEditingBrand({ ...editingBrand, originCountry: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Founded Year</label>
                  <input
                    type="text"
                    value={editingBrand.foundedYear || ''}
                    onChange={(e) =>
                      setEditingBrand({ ...editingBrand, foundedYear: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Sort Order</label>
                  <input
                    type="number"
                    value={editingBrand.sortOrder || 1}
                    onChange={(e) =>
                      setEditingBrand({
                        ...editingBrand,
                        sortOrder: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Short Summary *</label>
                <input
                  type="text"
                  required
                  minLength={10}
                  value={editingBrand.summary || ''}
                  onChange={(e) =>
                    setEditingBrand({ ...editingBrand, summary: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-black/15 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Full Editorial Description *</label>
                <textarea
                  rows={3}
                  required
                  minLength={20}
                  value={editingBrand.description || ''}
                  onChange={(e) =>
                    setEditingBrand({ ...editingBrand, description: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-black/15 text-sm"
                />
              </div>
              <div className="flex items-center gap-6 text-xs">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(editingBrand.featured)}
                    onChange={(e) =>
                      setEditingBrand({ ...editingBrand, featured: e.target.checked })
                    }
                  />
                  <span>Featured on Home</span>
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editingBrand.active !== false}
                    onChange={(e) =>
                      setEditingBrand({ ...editingBrand, active: e.target.checked })
                    }
                  />
                  <span>Active</span>
                </label>
              </div>
              <div className="flex gap-3">
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold"
                >
                  Save Brand
                </button>
                <button
                  type="button"
                  onClick={() => setEditingBrand(null)}
                  className="px-5 py-2.5 border border-black/15 text-xs"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {brands.map((brand) => {
              const prodCount = products.filter((p) => p.brandId === brand.id).length;
              return (
                <div
                  key={brand.id}
                  className="bg-white border border-black/[0.08] p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#525866]">
                      <span>{brand.originCountry}</span>
                      <span>#{brand.sortOrder}</span>
                    </div>
                    <h3 className="font-serif text-2xl text-[#101B35] mt-1">{brand.name}</h3>
                    <p className="text-xs text-[#525866] mt-1">{brand.summary}</p>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-black/[0.06] text-xs">
                    <span className="tabular-nums text-[#525866]">
                      {prodCount} products · {brand.active ? 'Active' : 'Hidden'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditingBrand(brand)}
                      className="font-semibold text-[#101B35] hover:underline"
                    >
                      Edit
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. ORDERS TAB */}
      {tab === 'orders' && (
        <div className="space-y-6">
          <div className="no-print flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="flex flex-1 gap-3">
              <input
                type="text"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Search order #, customer, mobile, or city..."
                className="flex-1 max-w-md px-3.5 py-2.5 bg-white border border-black/15 text-sm"
              />
              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
                className="px-3 py-2.5 bg-white border border-black/15 text-xs font-medium"
              >
                <option value="all">All Statuses</option>
                {ORDER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            {selectedCustomerUid && (
              <button
                type="button"
                onClick={() => setSelectedCustomerUid(null)}
                className="text-xs text-[#9E814B] font-semibold underline"
              >
                Clear Customer Filter
              </button>
            )}
          </div>

          {selectedOrder && (
            <div className="bg-white border border-black/20 p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/10 pb-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.14em] text-[#525866]">
                    Order Packing Slip & Fulfilment
                  </p>
                  <h2 className="font-mono text-2xl font-semibold text-[#101B35]">
                    {selectedOrder.orderNumber}
                  </h2>
                </div>
                <div className="no-print flex gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 border border-black/15 text-xs font-medium hover:bg-[#F2EFE9]"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print Order</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(null)}
                    className="px-4 py-2 border border-black/15 text-xs"
                  >
                    Close
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                <div className="space-y-1">
                  <p className="font-semibold text-[#101B35] uppercase tracking-[0.12em]">
                    Customer & Address
                  </p>
                  <p className="text-sm font-semibold">{selectedOrder.customerName}</p>
                  <p>{selectedOrder.mobileNumber}</p>
                  {selectedOrder.email && <p>{selectedOrder.email}</p>}
                  <p className="text-[#525866]">
                    {selectedOrder.deliveryAddress}, {selectedOrder.area}, {selectedOrder.city}
                  </p>
                  {selectedOrder.deliveryNotes && (
                    <p className="text-[#9E814B]">Note: {selectedOrder.deliveryNotes}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <p className="font-semibold text-[#101B35] uppercase tracking-[0.12em]">
                    Items & Totals
                  </p>
                  {selectedOrder.items.map((item) => (
                    <div key={item.productId} className="flex justify-between">
                      <span>
                        {item.brandName} · {item.name} ({item.sizeMl}ml) × {item.quantity}
                      </span>
                      <span className="tabular-nums font-medium">
                        {formatPkr(item.lineTotalPkr)}
                      </span>
                    </div>
                  ))}
                  <div className="pt-2 border-t border-black/10 flex justify-between font-semibold text-sm text-[#101B35]">
                    <span>Total ({selectedOrder.paymentMethod} · {selectedOrder.paymentStatus})</span>
                    <span className="tabular-nums">{formatPkr(selectedOrder.totalPkr)}</span>
                  </div>
                </div>
              </div>

              <form
                onSubmit={handleUpdateOrderStatus}
                className="no-print pt-4 border-t border-black/10 grid grid-cols-1 sm:grid-cols-4 gap-4 items-end"
              >
                <div>
                  <label className="block text-xs font-semibold mb-1">Order Status</label>
                  <select
                    value={orderStatusDraft}
                    onChange={(e) => setOrderStatusDraft(e.target.value as OrderStatus)}
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  >
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Courier Partner</label>
                  <input
                    type="text"
                    value={courierNameDraft}
                    onChange={(e) => setCourierNameDraft(e.target.value)}
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Tracking Reference</label>
                  <input
                    type="text"
                    value={courierRefDraft}
                    onChange={(e) => setCourierRefDraft(e.target.value)}
                    placeholder="AWB / CN Number"
                    className="w-full px-3 py-2 border border-black/15 text-sm font-mono"
                  />
                </div>
                <div>
                  <button
                    type="submit"
                    className="w-full py-2.5 px-4 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold hover:bg-[#243B63]"
                  >
                    Save Fulfilment Update
                  </button>
                </div>

                {(orderStatusDraft === 'Cancelled' ||
                  orderStatusDraft === 'Returned / Refunded') && (
                  <div className="sm:col-span-4">
                    <label className="block text-xs font-semibold mb-1">
                      Cancellation / Return Reason Note
                    </label>
                    <input
                      type="text"
                      value={cancelReasonDraft}
                      onChange={(e) => setCancelReasonDraft(e.target.value)}
                      placeholder="Record reason for cancellation or return..."
                      className="w-full px-3 py-2 border border-black/15 text-sm"
                    />
                  </div>
                )}

                {selectedOrder.status === 'New / Pending' && (
                  <label className="sm:col-span-4 inline-flex items-center gap-2 text-xs text-[#525866]">
                    <input
                      type="checkbox"
                      checked={deductStockOnConfirm}
                      onChange={(e) => setDeductStockOnConfirm(e.target.checked)}
                    />
                    <span>Automatically deduct ordered bottle quantities from inventory when confirming</span>
                  </label>
                )}
              </form>
            </div>
          )}

          <div className="no-print bg-white border border-black/[0.08] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-black/10 bg-[#FAF8F4] text-[#525866] uppercase tracking-[0.1em]">
                  <th className="py-3 px-4">Order #</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">City</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4">Total</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06]">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-[#525866]">
                      No orders match your filter.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => (
                    <tr key={order.id}>
                      <td className="py-3 px-4 font-mono font-semibold text-[#101B35]">
                        {order.orderNumber}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#1C1F26]">{order.customerName}</p>
                        <p className="text-[#525866]">{order.mobileNumber}</p>
                      </td>
                      <td className="py-3 px-4">{order.city}</td>
                      <td className="py-3 px-4">
                        <p>{order.paymentMethod}</p>
                        <p className="text-[#525866]">{order.paymentStatus}</p>
                      </td>
                      <td className="py-3 px-4 font-semibold tabular-nums">
                        {formatPkr(order.totalPkr)}
                      </td>
                      <td className="py-3 px-4 font-semibold text-[#9E814B]">
                        {order.status}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openOrderDetail(order)}
                          className="px-3 py-1.5 border border-[#101B35] text-[#101B35] font-medium hover:bg-[#F2EFE9]"
                        >
                          Process
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. CUSTOMERS TAB */}
      {tab === 'customers' && (
        <div className="bg-white border border-black/[0.08] overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-black/10 bg-[#FAF8F4] text-[#525866] uppercase tracking-[0.1em]">
                <th className="py-3 px-4">Customer Name</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Mobile</th>
                <th className="py-3 px-4">Default City</th>
                <th className="py-3 px-4">Orders</th>
                <th className="py-3 px-4 text-right">History</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {customers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#525866]">
                    No registered customers yet.
                  </td>
                </tr>
              ) : (
                customers.map((c) => {
                  const custOrders = orders.filter((o) => o.customerUid === c.uid);
                  return (
                    <tr key={c.uid}>
                      <td className="py-3 px-4 font-semibold text-[#101B35]">{c.fullName}</td>
                      <td className="py-3 px-4">{c.email}</td>
                      <td className="py-3 px-4">{c.mobileNumber || '—'}</td>
                      <td className="py-3 px-4">{c.defaultCity || '—'}</td>
                      <td className="py-3 px-4 tabular-nums">{custOrders.length}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCustomerUid(c.uid);
                            setTab('orders');
                          }}
                          className="px-3 py-1.5 border border-black/15 hover:bg-[#F2EFE9]"
                        >
                          View Orders
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* 6. PAYMENTS TAB */}
      {tab === 'payments' && (
        <div className="bg-white border border-black/[0.08] overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-black/10 bg-[#FAF8F4] text-[#525866] uppercase tracking-[0.1em]">
                <th className="py-3 px-4">Order #</th>
                <th className="py-3 px-4">Method</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-4">Reference</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Admin Verification Note</th>
                <th className="py-3 px-4 text-right">Verify</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#525866]">
                    No payment records recorded yet.
                  </td>
                </tr>
              ) : (
                payments.map((pay) => (
                  <tr key={pay.id}>
                    <td className="py-3 px-4 font-mono font-semibold text-[#101B35]">
                      {pay.orderNumber}
                    </td>
                    <td className="py-3 px-4">{pay.paymentMethod}</td>
                    <td className="py-3 px-4 font-semibold tabular-nums">
                      {formatPkr(pay.amountPkr)}
                    </td>
                    <td className="py-3 px-4 font-mono">
                      {pay.transactionReference || '—'}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#9E814B]">{pay.status}</td>
                    <td className="py-3 px-4">
                      <input
                        type="text"
                        value={paymentNotes[pay.id] ?? pay.verificationNote ?? ''}
                        onChange={(e) =>
                          setPaymentNotes((prev) => ({
                            ...prev,
                            [pay.id]: e.target.value,
                          }))
                        }
                        placeholder="Verification note..."
                        className="w-48 px-2.5 py-1.5 border border-black/15 text-xs"
                      />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <select
                        value={pay.status}
                        onChange={(e) =>
                          void handleUpdatePaymentStatus(
                            pay,
                            e.target.value as PaymentStatus,
                          )
                        }
                        className="px-2.5 py-1.5 border border-[#101B35] text-xs font-medium"
                      >
                        {PAYMENT_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* 7. PROMOTIONS TAB */}
      {tab === 'promotions' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl text-[#101B35]">Discount Codes</h2>
            <button
              type="button"
              onClick={() =>
                setEditingPromo({
                  code: '',
                  description: '',
                  discountType: 'percentage',
                  discountValue: 10,
                  minOrderPkr: 30000,
                  maxUses: 100,
                  usedCount: 0,
                  validFrom: '2026-01-01',
                  validUntil: '2027-12-31',
                  active: true,
                })
              }
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>Create Promo Code</span>
            </button>
          </div>

          {editingPromo && (
            <form
              onSubmit={handleSavePromo}
              className="bg-white border border-black/15 p-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Code *</label>
                  <input
                    type="text"
                    required
                    value={editingPromo.code || ''}
                    onChange={(e) =>
                      setEditingPromo({
                        ...editingPromo,
                        code: e.target.value.toUpperCase(),
                      })
                    }
                    placeholder="NOIR15"
                    className="w-full px-3 py-2 border border-black/15 text-sm font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Type</label>
                  <select
                    value={editingPromo.discountType || 'percentage'}
                    onChange={(e) =>
                      setEditingPromo({
                        ...editingPromo,
                        discountType: e.target.value as 'percentage' | 'fixed_pkr',
                      })
                    }
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed_pkr">Fixed Amount (PKR)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Value *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={editingPromo.discountValue || 10}
                    onChange={(e) =>
                      setEditingPromo({
                        ...editingPromo,
                        discountValue: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Min Order (PKR)</label>
                  <input
                    type="number"
                    min={0}
                    value={editingPromo.minOrderPkr || 0}
                    onChange={(e) =>
                      setEditingPromo({
                        ...editingPromo,
                        minOrderPkr: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Description</label>
                  <input
                    type="text"
                    value={editingPromo.description || ''}
                    onChange={(e) =>
                      setEditingPromo({ ...editingPromo, description: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Valid Until</label>
                  <input
                    type="date"
                    value={editingPromo.validUntil || '2027-12-31'}
                    onChange={(e) =>
                      setEditingPromo({ ...editingPromo, validUntil: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Max Uses</label>
                  <input
                    type="number"
                    min={1}
                    value={editingPromo.maxUses || 100}
                    onChange={(e) =>
                      setEditingPromo({
                        ...editingPromo,
                        maxUses: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-black/15 text-sm"
                  />
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold"
                >
                  Save Promotion
                </button>
                <button
                  type="button"
                  onClick={() => setEditingPromo(null)}
                  className="px-5 py-2.5 border border-black/15 text-xs"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-black/[0.08] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-black/10 bg-[#FAF8F4] text-[#525866] uppercase tracking-[0.1em]">
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Discount</th>
                  <th className="py-3 px-4">Min Order</th>
                  <th className="py-3 px-4">Validity</th>
                  <th className="py-3 px-4">Usage</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06]">
                {promotions.map((promo) => (
                  <tr key={promo.id}>
                    <td className="py-3 px-4 font-mono font-semibold text-[#101B35]">
                      {promo.code}
                    </td>
                    <td className="py-3 px-4 tabular-nums">
                      {promo.discountType === 'percentage'
                        ? `${promo.discountValue}%`
                        : formatPkr(promo.discountValue)}
                    </td>
                    <td className="py-3 px-4 tabular-nums">{formatPkr(promo.minOrderPkr)}</td>
                    <td className="py-3 px-4 tabular-nums">
                      {promo.validFrom} → {promo.validUntil}
                    </td>
                    <td className="py-3 px-4 tabular-nums">
                      {promo.usedCount} / {promo.maxUses}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => setEditingPromo(promo)}
                        className="px-2.5 py-1 border border-black/15"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeletePromo(promo.code)}
                        className="p-1 text-red-700 hover:bg-red-50"
                        aria-label="Delete promo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 8. CONTENT & INQUIRIES TAB */}
      {tab === 'content' && (
        <div className="space-y-10">
          <form
            onSubmit={handleSaveContent}
            className="bg-white border border-black/[0.08] p-6 sm:p-8 space-y-6"
          >
            <h2 className="font-serif text-2xl text-[#101B35] border-b border-black/10 pb-3">
              Banners, Delivery, Bank Details & Policies
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Announcement Bar</label>
                <input
                  type="text"
                  value={contentDraft.announcementText}
                  onChange={(e) =>
                    setContentDraft({ ...contentDraft, announcementText: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-black/15 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Hero Title</label>
                <input
                  type="text"
                  value={contentDraft.heroTitle}
                  onChange={(e) =>
                    setContentDraft({ ...contentDraft, heroTitle: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-black/15 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Hero Subtitle</label>
              <textarea
                rows={2}
                value={contentDraft.heroSubtitle}
                onChange={(e) =>
                  setContentDraft({ ...contentDraft, heroSubtitle: e.target.value })
                }
                className="w-full px-3 py-2 border border-black/15 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Free Delivery Threshold (PKR)
                </label>
                <input
                  type="number"
                  value={contentDraft.freeDeliveryThresholdPkr}
                  onChange={(e) =>
                    setContentDraft({
                      ...contentDraft,
                      freeDeliveryThresholdPkr: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 border border-black/15 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Standard Delivery Fee (PKR)
                </label>
                <input
                  type="number"
                  value={contentDraft.standardDeliveryFeePkr}
                  onChange={(e) =>
                    setContentDraft({
                      ...contentDraft,
                      standardDeliveryFeePkr: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 border border-black/15 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Express Delivery Fee (PKR)
                </label>
                <input
                  type="number"
                  value={contentDraft.expressDeliveryFeePkr}
                  onChange={(e) =>
                    setContentDraft({
                      ...contentDraft,
                      expressDeliveryFeePkr: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 border border-black/15 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Bank Account Title</label>
                <input
                  type="text"
                  value={contentDraft.bankAccountTitle}
                  onChange={(e) =>
                    setContentDraft({ ...contentDraft, bankAccountTitle: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-black/15 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Bank Name</label>
                <input
                  type="text"
                  value={contentDraft.bankName}
                  onChange={(e) =>
                    setContentDraft({ ...contentDraft, bankName: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-black/15 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">IBAN</label>
                <input
                  type="text"
                  value={contentDraft.bankIban}
                  onChange={(e) =>
                    setContentDraft({ ...contentDraft, bankIban: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-black/15 text-sm font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Shipping Policy</label>
                <textarea
                  rows={3}
                  value={contentDraft.shippingPolicy}
                  onChange={(e) =>
                    setContentDraft({ ...contentDraft, shippingPolicy: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-black/15 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Returns Policy</label>
                <textarea
                  rows={3}
                  value={contentDraft.returnsPolicy}
                  onChange={(e) =>
                    setContentDraft({ ...contentDraft, returnsPolicy: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-black/15 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              className="px-6 py-3 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold hover:bg-[#243B63]"
            >
              Publish Content Updates
            </button>
          </form>

          {/* Customer Inquiries */}
          <div className="bg-white border border-black/[0.08] p-6 space-y-4">
            <h2 className="font-serif text-2xl text-[#101B35]">
              Customer Inquiries ({inquiries.length})
            </h2>
            {inquiries.length === 0 ? (
              <p className="text-sm text-[#525866]">No inquiries submitted yet.</p>
            ) : (
              <div className="divide-y divide-black/[0.06] text-xs">
                {inquiries.map((inq) => (
                  <div key={inq.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <p className="font-semibold text-[#101B35]">
                        {inq.subject} · <span className="text-[#9E814B]">{inq.status}</span>
                      </p>
                      <p className="text-[#525866]">
                        From {inq.fullName} ({inq.email})
                        {inq.orderNumber ? ` · Order ${inq.orderNumber}` : ''}
                      </p>
                      <p className="text-[#1C1F26]">{inq.message}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleResolveInquiry(inq)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-black/15 hover:bg-[#F2EFE9] self-start shrink-0"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{inq.status === 'Open' ? 'Mark Resolved' : 'Reopen'}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
