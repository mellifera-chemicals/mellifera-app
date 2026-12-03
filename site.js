export const S = {
  ar: {
    nav: { about: 'عن الشركة', fields: 'مجالات العمل', how: 'كيف تطلب', contact: 'تواصل' },
    intro: 'شركة مصرية انطلقت رسميا عام ٢٠٢٥، وخبرة فريقها في مجال الكيماويات {Y} سنة منذ عام ١٩٩٨، وتعمل في الكيماويات والمقاولات والتصدير.',
    stats: [['{Y} سنة', 'خبرة الفريق في مجال الكيماويات منذ ١٩٩٨'], ['من ١ كجم', 'إلى مئات الأطنان: نوفر جميع الكميات'], ['يومان', 'أقصى مدة للرد على طلب عرض السعر'], ['مصر وخارجها', 'التوصيل داخل مصر وخارجها']],
    aboutTitle: 'عن الشركة',
    about: [
      'مليفيرا للكيماويات والمقاولات والتصدير شركة مصرية انطلقت رسميا عام ٢٠٢٥.',
      'خبرة فريقنا في مجال الكيماويات تمتد {Y} سنة منذ عام ١٩٩٨، عملنا خلالها مع شركات أخرى، ومن ذلك التصنيع لدى الغير. والشركة امتداد لهذه الخبرة تحت اسم واحد.',
    ],
    values: [['الأمانة', 'نلتزم بما نتفق عليه.'], ['الجودة', 'نهتم بالتفاصيل منذ الطلب حتى التسليم.'], ['الالتزام', 'مواعيد واضحة ومتابعة حتى التسليم.']],
    howTitle: 'كيف تطلب',
    how: [['١', 'أرسل طلبك', 'عبر واتساب أو من خلال النموذج، مع ذكر المنتج والكمية.'], ['٢', 'نرد بعرض سعر', 'خلال أقل من يومي عمل. الأسعار حسب سعر السوق.'], ['٣', 'نؤكد ونجهز', 'نتفق على الكمية والعبوة وموعد التسليم، ثم نجهز الطلب.'], ['٤', 'التوصيل والمتابعة', 'توصيل داخل مصر وخارجها، ومتابعة بعد التسليم.']],
    formTitle: 'أرسل طلبك',
    fName: 'الاسم', fPhone: 'رقم الهاتف', fMsg: 'تفاصيل الطلب', send: 'أرسل عبر واتساب',
    waText: (n, p, m) => `طلب جديد من موقع مليفيرا\nالاسم: ${n}\nالهاتف: ${p}\nالتفاصيل: ${m}`,
  },
  en: {
    nav: { about: 'About', fields: 'What we do', how: 'How to order', contact: 'Contact' },
    intro: 'An Egyptian company officially launched in 2025, backed by a team with {Y} years of experience in chemicals since 1998, working in chemicals, contracting and export.',
    stats: [['{Y} years', 'Team experience in chemicals since 1998'], ['From 1 kg', 'To hundreds of tons: we supply any quantity'], ['2 days', 'Maximum time to reply to a quote request'], ['Egypt and abroad', 'Delivery inside and outside Egypt']],
    aboutTitle: 'About the company',
    about: [
      'Mellifera for Chemicals, Contracting and Export is an Egyptian company officially launched in 2025.',
      'Our team has worked in the chemicals field for {Y} years, since 1998, with other companies, including contract manufacturing for third parties. The company carries that experience forward under one name.',
    ],
    values: [['Integrity', 'We keep what we agree on.'], ['Quality', 'We care about the details from order to delivery.'], ['Commitment', 'Clear timelines and follow-up until delivery.']],
    howTitle: 'How to order',
    how: [['1', 'Send your request', 'On WhatsApp or the form, with the product and quantity.'], ['2', 'We reply with a quote', 'In under two working days. Prices follow the market.'], ['3', 'Confirm and prepare', 'We agree the quantity, packing and delivery date.'], ['4', 'Delivery and follow-up', 'Delivery inside and outside Egypt, and follow-up after delivery.']],
    formTitle: 'Send your request',
    fName: 'Name', fPhone: 'Phone', fMsg: 'Request details', send: 'Send on WhatsApp',
    waText: (n, p, m) => `New request from the Mellifera website\nName: ${n}\nPhone: ${p}\nDetails: ${m}`,
  },
};
