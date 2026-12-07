export const company = {
  name: { en: 'Metal Work Co.', ar: 'شركة تصنيع المعادن' },
  email: 'info@mwc.com.sa',
  website: 'www.mwc.com.sa',
  logoFile: 'logo.png', // server/assets/logo.png
  colors: { blue: '#355eb4', red: '#e71d25', divider: '#565658' },
  disclaimer: {
    en: 'Subject to change without notice. Technical specifications may change, depending on the chosen options and accessories. All photos and diagrams are for illustration only.',
    ar: 'التفاصيل والمواصفات الفنية يمكن تغييرها دون إشعار مسبق وفقاً للملحقات والتجهيزات المختارة، الرسم الفني والصور فقط للتوضيح'
  },
  labels: {
    pobox: { en: 'P.O. Box', ar: 'ص.ب' },
    postal: { en: 'Postal Code', ar: 'الرمز البريدي' },
    tel: { en: 'Tel', ar: 'هاتف' },
    fax: { en: 'Fax', ar: 'فاكس' },
    techData: { en: 'Technical Data', ar: 'البيانات الفنية' },
    gallery: { en: 'Photos & Drawings', ar: 'الصور والرسومات' },
    model: { en: 'MODEL', ar: 'الطراز' }
  },
  // Printed in the footer of the LAST page, left to right, exactly like the master template.
  // Numbers copied from the template — verify against your letterhead.
  branches: [
    { name: { en: 'Dammam Branch', ar: 'فرع الدمام' }, pobox: '7267', postal: '31462', tel: '013/8413144', fax: '013/5420423' },
    { name: { en: 'Riyadh Branch', ar: 'فرع الرياض' }, pobox: '41789', postal: '11531', tel: '011/2709900', fax: '011/2709930' },
    { name: { en: 'Head Office - Jeddah', ar: 'المركز الرئيسي جدة' }, pobox: '14311', postal: '21424', tel: '012/6990222', fax: '012/6990355' }
  ]
};
