// Store policies: Contact, Shipping, Refund & Cancellation, Terms and Privacy.
// Razorpay (and Indian e-commerce rules) require these to be public before live payments.
// Numbers come from the same settings checkout uses, so the pages never disagree with the store.
import { Link } from 'react-router-dom'
import { CONTACT } from '../data/contact'
import { BUSINESS, businessName } from '../data/business'
import { DELIVERY, FREE_SHIPPING_OVER, SHIPPING_FEE, formatINR } from '../data/products'
import { Instagram, Mail, Phone, WhatsApp } from '../components/Icons'

function LegalPage({ label, title, children }) {
  return (
    <div className="container legal">
      <span className="mono-label">{label}</span>
      <h1 className="display">{title}</h1>
      <p className="muted legal-updated">Last updated {BUSINESS.policiesUpdated}</p>
      <div className="legal-body">{children}</div>
      <nav className="legal-nav">
        {POLICIES.map(([to, name]) => <Link key={to} to={to}>{name}</Link>)}
      </nav>
    </div>
  )
}

export const POLICIES = [
  ['/contact', 'Contact us'],
  ['/shipping-policy', 'Shipping policy'],
  ['/refund-policy', 'Refund & cancellation'],
  ['/terms', 'Terms & conditions'],
  ['/privacy', 'Privacy policy'],
]

const ReachUs = () => (
  <ul className="legal-contact">
    <li><Phone width={16} /> <a href={CONTACT.phoneHref}>{CONTACT.phoneDisplay}</a></li>
    <li><WhatsApp width={16} /> <a href={CONTACT.whatsappHref} target="_blank" rel="noopener noreferrer">WhatsApp {CONTACT.whatsappDisplay}</a></li>
    <li><Mail width={16} /> <a href={CONTACT.emailHref}>{CONTACT.email}</a></li>
    <li><Instagram width={16} /> <a href={CONTACT.instagramHref} target="_blank" rel="noopener noreferrer">{CONTACT.instagramHandle}</a></li>
  </ul>
)

const Grievance = () => (
  <>
    <h2>Grievance officer</h2>
    <p>
      If you are not happy with how we handled a complaint, you can escalate it to our grievance officer
      {BUSINESS.grievanceOfficer ? <>, <strong>{BUSINESS.grievanceOfficer}</strong>,</> : null} at <a href={CONTACT.emailHref}>{CONTACT.email}</a> or {CONTACT.phoneDisplay}.
      We acknowledge complaints within 48 hours and aim to resolve them within one month.
    </p>
  </>
)

export function Contact() {
  return (
    <LegalPage label="Help" title="Contact us">
      <p>Questions about a pair, your size or an order? Message us on WhatsApp for the fastest reply, or use any of the options below.</p>
      <ReachUs />
      <h2>Office address</h2>
      <p>
        <strong>{businessName().replace('FlipDrip', 'Flip Drip')}</strong>{BUSINESS.legalName && BUSINESS.legalName !== BUSINESS.tradeName ? <> (trading as {BUSINESS.tradeName})</> : null}
        {BUSINESS.address && <><br />{BUSINESS.address}</>}
        {BUSINESS.gstin && <><br />GSTIN: {BUSINESS.gstin}</>}
      </p>
      <p>You can also send us a message from the <Link to="/help">help centre</Link>. For an existing order, include your order number (it starts with FD).</p>
      <Grievance />
    </LegalPage>
  )
}

export function ShippingPolicy() {
  return (
    <LegalPage label="Policies" title="Shipping policy">
      <h2>Where we deliver</h2>
      <p>We ship across India to any serviceable pincode. You can check a pincode on any product page before ordering.</p>
      <h2>Delivery time</h2>
      <p>Orders are delivered within <strong>{DELIVERY.label}</strong> of being placed. This includes our authenticity check on every pair before it is dispatched. Delivery to remote areas can occasionally take longer; we will keep you updated if it does.</p>
      <h2>Shipping charges</h2>
      <p>Shipping is <strong>free on orders over {formatINR(FREE_SHIPPING_OVER)}</strong>. Orders below that carry a flat shipping fee of {formatINR(SHIPPING_FEE)}, shown at checkout before you pay.</p>
      <h2>Tracking</h2>
      <p>Once your order ships we send you the courier name and tracking number. You can also see your order status under <Link to="/profile?tab=orders">My orders</Link>.</p>
      <h2>Partial cash on delivery</h2>
      <p>With partial COD, 50% of the order value is paid online to confirm the order and the remaining 50% is paid to the courier on delivery. See our <Link to="/refund-policy">refund &amp; cancellation policy</Link> for what happens if a COD parcel is refused.</p>
      <h2>Address and delivery attempts</h2>
      <p>Please make sure your address, pincode and phone number are correct; we are not responsible for delays caused by incorrect details. If a delivery cannot be completed after the courier's attempts, the parcel returns to us and we will contact you to arrange re-delivery (re-delivery may carry an extra shipping charge).</p>
      <h2>Questions</h2>
      <ReachUs />
    </LegalPage>
  )
}

export function RefundPolicy() {
  return (
    <LegalPage label="Policies" title="Refund & cancellation">
      <h2>No returns or exchanges</h2>
      <p>Every pair is checked and sealed before it ships, so we <strong>do not accept returns or exchanges</strong> for change of mind, size or fit. Please use the <Link to="/help#sizing">size guide</Link> or message us on WhatsApp before ordering if you are unsure about sizing.</p>
      <h2>Cancelling an order</h2>
      <ul>
        <li><strong>Before it ships:</strong> you can cancel by contacting us with your order number. We refund the full amount you paid.</li>
        <li><strong>After it ships:</strong> the order can no longer be cancelled.</li>
        <li><strong>If we cancel:</strong> if a pair is unavailable or does not pass our authenticity check, we cancel the order and refund the full amount you paid.</li>
      </ul>
      <h2>Wrong or damaged pair</h2>
      <p>If you receive the wrong product or size, or the pair is damaged in transit, tell us within <strong>48 hours of delivery</strong> on WhatsApp or email, with your order number, photos and an unboxing video. Once verified, we send a replacement; if a replacement is not available, we give you a full refund.</p>
      <h2>Authenticity guarantee</h2>
      <p>Every pair passes our legit check. If a pair you bought from us is proven not to be authentic, we refund 2x the price you paid for it.</p>
      <h2>Refused partial-COD orders</h2>
      <p>If a partial cash-on-delivery order is refused at delivery, we refund the advance after deducting the actual courier charges for delivering and returning the parcel.</p>
      <h2>How refunds are paid</h2>
      <p>Approved refunds are made to the original payment method (UPI, card, netbanking or wallet) within <strong>5–7 working days</strong>. Your bank may take a few extra days to show it. Cash paid to the courier on delivery is refunded by bank transfer or UPI to an account you share with us.</p>
      <h2>Contact</h2>
      <ReachUs />
    </LegalPage>
  )
}

export function Terms() {
  const name = businessName()
  return (
    <LegalPage label="Policies" title="Terms & conditions">
      <p>These terms apply when you browse or buy from the {BUSINESS.tradeName} website, operated by <strong>{name}</strong>{BUSINESS.address ? <>, {BUSINESS.address}</> : null}. By placing an order you agree to them.</p>
      <h2>Products</h2>
      <p>We sell brand-new sneakers. Every pair is checked for authenticity before dispatch. Photos are for illustration; colours can look slightly different on different screens.</p>
      <h2>Prices and payment</h2>
      <p>All prices are in Indian rupees and include applicable taxes. Shipping charges, if any, are shown at checkout. Payments are processed securely by Razorpay (UPI, cards, netbanking and wallets); we never see or store your card details. With partial cash on delivery, 50% is paid online and the rest on delivery. If a price is shown incorrectly because of an error, we may cancel the order and refund you in full.</p>
      <h2>Orders</h2>
      <p>An order is confirmed once payment (or the partial-COD advance) is received. We may cancel an order if a pair is unavailable, fails our authenticity check, or if we suspect fraud; in that case you get a full refund.</p>
      <h2>Shipping, cancellations and refunds</h2>
      <p>Delivery takes {DELIVERY.label}. See our <Link to="/shipping-policy">shipping policy</Link> and <Link to="/refund-policy">refund &amp; cancellation policy</Link>. We do not accept returns or exchanges for change of mind, size or fit.</p>
      <h2>Your account</h2>
      <p>Keep your password safe; you are responsible for orders placed from your account. Give us accurate contact and delivery details.</p>
      <h2>Promo codes</h2>
      <p>Promo codes have the conditions shown with them, cannot be exchanged for cash, and may be withdrawn at any time.</p>
      <h2>Liability</h2>
      <p>To the extent the law allows, our liability for any order is limited to the amount you paid for it. Nothing in these terms limits your rights under Indian consumer protection law.</p>
      <h2>Governing law</h2>
      <p>These terms are governed by the laws of India{BUSINESS.jurisdiction ? <>, and disputes are subject to the courts of {BUSINESS.jurisdiction}</> : null}.</p>
      <h2>Contact</h2>
      <ReachUs />
      <Grievance />
    </LegalPage>
  )
}

export function Privacy() {
  return (
    <LegalPage label="Policies" title="Privacy policy">
      <p>This policy explains what personal information {businessName()} collects through this website, why, and your choices. We follow the Digital Personal Data Protection Act, 2023 and other applicable Indian law.</p>
      <h2>What we collect</h2>
      <ul>
        <li><strong>Account details:</strong> your name, email address, phone number and password (stored encrypted by our authentication provider).</li>
        <li><strong>Order details:</strong> delivery addresses, the products you order, and payment status.</li>
        <li><strong>Payments:</strong> payments are handled by Razorpay. We receive a payment reference and status, never your card, UPI PIN or bank login details.</li>
        <li><strong>Usage:</strong> pages you visit, searches, and items added to your bag or wishlist, so we can run and improve the store.</li>
        <li><strong>Messages:</strong> anything you send us through the contact form, WhatsApp or email, and your email if you subscribe to drop alerts.</li>
      </ul>
      <h2>How we use it</h2>
      <p>To process and deliver orders, take payments, provide customer support, keep your bag and wishlist in sync across devices, prevent fraud, and (only if you subscribe) send you drop alerts. We do not sell your personal information.</p>
      <h2>Who we share it with</h2>
      <p>Only with the services needed to run the store: Razorpay (payments), our courier partners (your name, address and phone, to deliver), Supabase (secure database and sign-in hosting) and Vercel (website hosting). We may also share information when the law requires it.</p>
      <h2>Cookies and local storage</h2>
      <p>The website stores your bag, wishlist and sign-in session in your browser so they are there when you come back. We do not use advertising cookies.</p>
      <h2>How long we keep it</h2>
      <p>We keep account and order records for as long as your account is open and as long as needed for tax, accounting and legal purposes. You can ask us to delete your account at any time.</p>
      <h2>Your rights</h2>
      <p>You can ask to see, correct or delete your personal information, or withdraw consent for drop alerts, by emailing <a href={CONTACT.emailHref}>{CONTACT.email}</a>. You can update your name, phone and addresses yourself under <Link to="/profile?tab=settings">My account</Link>.</p>
      <h2>Security</h2>
      <p>Data is sent over encrypted connections, and access to customer data is restricted to the store's admins. No system is perfectly secure, but we take reasonable steps to protect your information.</p>
      <h2>Changes</h2>
      <p>We may update this policy; the date at the top shows when it last changed.</p>
      <Grievance />
    </LegalPage>
  )
}
