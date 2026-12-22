// FlipDrip's legal/business details, shown on the Contact, Terms, Privacy and policy pages.
// Fill these in before applying for Razorpay live mode: reviewers check that the website names
// the business and gives an address. Anything left empty is simply not shown (never a placeholder).
export const BUSINESS = {
  tradeName: 'FlipDrip',
  // Registered/legal name, e.g. "Tamish Sharma (Proprietor, FlipDrip)" or "FlipDrip Retail LLP".
  legalName: '',
  // Full postal address of the business, e.g. "12 Example Road, Rohini, New Delhi, Delhi 110085".
  address: '242 Espace, Nirvana Country, Sector 50, Gurugram, Haryana, India',
  // GSTIN, if registered.
  gstin: '06DOGPG2818H1Z3',
  // Named person customers can escalate complaints to (Consumer Protection (E-Commerce) Rules, 2020).
  grievanceOfficer: '',
  // City whose courts handle disputes, e.g. "New Delhi".
  jurisdiction: '',
  // Date the policies below take effect.
  policiesUpdated: '13 December 2026',
}

export const businessName = () => BUSINESS.legalName || BUSINESS.tradeName
