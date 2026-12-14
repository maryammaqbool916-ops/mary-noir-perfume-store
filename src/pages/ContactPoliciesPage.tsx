import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Mail, MessageSquare, Phone, ChevronDown } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { generateId, setPageTitle } from '../lib/formatters';

type PolicyTab = 'faqs' | 'shipping' | 'returns' | 'privacy' | 'terms';

export function ContactPoliciesPage() {
  const { user, profile, siteContent, signInWithGoogle, showToast } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as PolicyTab) || 'faqs';

  const [activeTab, setActiveTab] = useState<PolicyTab>(initialTab);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [email, setEmail] = useState(profile?.email || user?.email || '');
  const [mobileNumber, setMobileNumber] = useState(profile?.mobileNumber || '');
  const [orderNumber, setOrderNumber] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setPageTitle('Contact & Policies');
  }, []);

  useEffect(() => {
    const t = searchParams.get('tab') as PolicyTab | null;
    if (t && ['faqs', 'shipping', 'returns', 'privacy', 'terms'].includes(t)) {
      setActiveTab(t);
    }
  }, [searchParams]);

  useEffect(() => {
    if (profile) {
      setFullName((p) => p || profile.fullName || '');
      setEmail((p) => p || profile.email || '');
      setMobileNumber((p) => p || profile.mobileNumber || '');
    }
  }, [profile]);

  const handleSubmitInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      let activeUser = user;
      if (!activeUser) {
        activeUser = await signInWithGoogle();
        if (!activeUser) {
          setSubmitting(false);
          return;
        }
      }
      const id = generateId('inq');
      await setDoc(doc(db, 'contactInquiries', id), {
        id,
        customerUid: activeUser.uid,
        fullName: fullName.trim(),
        email: email.trim() || activeUser.email || '',
        ...(mobileNumber.trim() ? { mobileNumber: mobileNumber.trim() } : {}),
        ...(orderNumber.trim() ? { orderNumber: orderNumber.trim().toUpperCase() } : {}),
        subject: subject.trim(),
        message: message.trim(),
        status: 'Open',
        createdAt: serverTimestamp(),
      });
      setSubject('');
      setMessage('');
      setOrderNumber('');
      showToast('Your concierge inquiry has been recorded.', 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'contactInquiries');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
      <div className="max-w-2xl space-y-2">
        <p className="text-xs uppercase tracking-[0.18em] text-[#9E814B] font-medium">
          Client Concierge & Governance
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl text-[#101B35]">
          Contact & Store Policies
        </h1>
        <p className="text-sm text-[#525866]">
          Reach our Karachi concierge desk for order assistance, sourcing verification questions, or policy guidance.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Contact Channels + Inquiry Form */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-[#101B35] text-[#FAF8F4] p-7 space-y-4">
            <h2 className="font-serif text-2xl">Direct Channels</h2>
            <div className="space-y-3 text-xs text-[#FAF8F4]/85">
              <p className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#B89A62]" />
                <span>Telephone: {siteContent.supportPhone}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <MessageSquare className="w-4 h-4 text-[#B89A62]" />
                <span>WhatsApp Concierge: {siteContent.supportWhatsapp}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#B89A62]" />
                <span>Email: {siteContent.supportEmail}</span>
              </p>
            </div>
            <p className="text-[11px] text-[#FAF8F4]/60 pt-2 border-t border-white/10">
              Monday – Saturday, 10:00 AM – 7:00 PM PKT
            </p>
          </div>

          <form
            onSubmit={handleSubmitInquiry}
            className="bg-white border border-black/[0.08] p-7 space-y-4"
          >
            <h2 className="font-serif text-2xl text-[#101B35]">Send an Inquiry</h2>
            <div>
              <label className="block text-xs font-semibold mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 border border-black/15 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Email *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-black/15 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Order # (Optional)</label>
                <input
                  type="text"
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value)}
                  placeholder="MN-2026-..."
                  className="w-full px-3 py-2 border border-black/15 text-sm font-mono uppercase"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Subject *</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 border border-black/15 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Message *</label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full px-3 py-2 border border-black/15 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 bg-[#101B35] text-[#FAF8F4] text-xs font-semibold tracking-wider uppercase hover:bg-[#243B63] disabled:opacity-50"
            >
              {submitting ? 'Sending...' : user ? 'Submit Inquiry' : 'Sign In & Submit Inquiry'}
            </button>
          </form>
        </div>

        {/* FAQs & Policies */}
        <div className="lg:col-span-7 bg-white border border-black/[0.08] p-7 sm:p-9 space-y-6">
          <div className="flex flex-wrap gap-4 border-b border-black/10 pb-3">
            {[
              { id: 'faqs', label: 'FAQs' },
              { id: 'shipping', label: 'Shipping Policy' },
              { id: 'returns', label: 'Returns & Refunds' },
              { id: 'privacy', label: 'Privacy Policy' },
              { id: 'terms', label: 'Terms of Sale' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setActiveTab(t.id as PolicyTab);
                  setSearchParams({ tab: t.id });
                }}
                className={`text-xs sm:text-sm font-medium pb-2 border-b-2 -mb-[13px] transition-colors whitespace-nowrap ${
                  activeTab === t.id
                    ? 'border-[#101B35] text-[#101B35]'
                    : 'border-transparent text-[#525866] hover:text-[#101B35]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {activeTab === 'faqs' && (
            <div className="divide-y divide-black/[0.07]">
              {siteContent.faqs.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={faq.question} className="py-4">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full flex items-center justify-between gap-4 text-left"
                    >
                      <span className="font-semibold text-sm text-[#101B35]">
                        {faq.question}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#525866] shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="text-sm text-[#525866] leading-relaxed mt-2.5">
                        {faq.answer}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'shipping' && (
            <div className="space-y-4">
              <h2 className="font-serif text-3xl text-[#101B35]">Shipping & Delivery</h2>
              <p className="text-sm text-[#525866] leading-relaxed whitespace-pre-line">
                {siteContent.shippingPolicy}
              </p>
              <p className="text-xs text-[#1C1F26] pt-2">
                COD Supported Cities: {siteContent.codSupportedCities.join(', ')}
              </p>
            </div>
          )}

          {activeTab === 'returns' && (
            <div className="space-y-4">
              <h2 className="font-serif text-3xl text-[#101B35]">Returns & Refunds</h2>
              <p className="text-sm text-[#525866] leading-relaxed whitespace-pre-line">
                {siteContent.returnsPolicy}
              </p>
            </div>
          )}

          {activeTab === 'privacy' && (
            <div className="space-y-4">
              <h2 className="font-serif text-3xl text-[#101B35]">Privacy & Data Protection</h2>
              <p className="text-sm text-[#525866] leading-relaxed whitespace-pre-line">
                {siteContent.privacyPolicy}
              </p>
            </div>
          )}

          {activeTab === 'terms' && (
            <div className="space-y-4">
              <h2 className="font-serif text-3xl text-[#101B35]">Terms & Conditions</h2>
              <p className="text-sm text-[#525866] leading-relaxed whitespace-pre-line">
                {siteContent.termsPolicy}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
