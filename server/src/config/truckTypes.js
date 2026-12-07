// Starter presets for the different truck / body types.
// Each preset lists the sections a spec of that type normally has (template order:
// General Features, Body Features, <type-specific sections>, Accessories, Finishing).
// EDIT / ADD types here to match your real product range — the app and the AI read this file.

const S = (en, ar) => ({ en, ar });

const GENERAL = S('General Features', 'الملامح العامة');
const BODY = S('Body Features', 'الصندوق');
const HYDRAULIC = S('Hydraulic System', 'نظام الهيدروليك');
const ACCESSORIES = S('Accessories', 'ملحقات');
const FINISHING = S('Finishing', 'الدهان');

export const truckTypes = [
  {
    key: 'rear-loader',
    name: S('Rear Loading Refuse Compactor', 'صندوق ضاغط نفايات تحميل خلفي'),
    sections: [GENERAL, BODY, HYDRAULIC, S('Hopper', 'القادوس'), ACCESSORIES, FINISHING]
  },
  {
    key: 'front-loader',
    name: S('Front Loading Refuse Compactor', 'صندوق ضاغط نفايات تحميل أمامي'),
    sections: [GENERAL, BODY, HYDRAULIC, S('Front Lifting Arms', 'أذرع الرفع الأمامية'), ACCESSORIES, FINISHING]
  },
  {
    key: 'side-loader',
    name: S('Side Loading Refuse Compactor', 'صندوق ضاغط نفايات تحميل جانبي'),
    sections: [GENERAL, BODY, HYDRAULIC, S('Side Lifting Arm', 'ذراع الرفع الجانبي'), ACCESSORIES, FINISHING]
  },
  {
    key: 'hook-lift',
    name: S('Hook Lift Truck Body', 'نظام رفع الحاويات (هوك لفت)'),
    sections: [GENERAL, BODY, HYDRAULIC, S('Hook Lift Frame', 'إطار الرفع'), ACCESSORIES, FINISHING]
  },
  {
    key: 'tipper',
    name: S('Tipper / Dump Body', 'صندوق قلاب'),
    sections: [GENERAL, BODY, HYDRAULIC, S('Tipping Mechanism', 'آلية القلب'), ACCESSORIES, FINISHING]
  },
  {
    key: 'water-tanker',
    name: S('Water Tanker', 'صهريج مياه'),
    sections: [GENERAL, S('Tank', 'الخزان'), S('Pump & Piping', 'المضخة والأنابيب'), ACCESSORIES, FINISHING]
  },
  {
    key: 'vacuum-tanker',
    name: S('Vacuum / Sewage Tanker', 'صهريج شفط مجاري'),
    sections: [GENERAL, S('Tank', 'الخزان'), S('Vacuum Pump & Piping', 'مضخة التفريغ والأنابيب'), ACCESSORIES, FINISHING]
  }
];

export const getTruckType = (key) => truckTypes.find((t) => t.key === key);
