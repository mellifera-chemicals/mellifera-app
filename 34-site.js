export const S = {
  ar: {
    nav: { about: 'عن الشركة', fields: 'مجالات العمل', how: 'طريقة العمل', contact: 'تواصل' },
    intro: 'شركة مصرية تأسست عام ٢٠٢٥، يعمل فريقها في مجال الأسمدة منذ نحو عام ٢٠٠٠، في الكيماويات والمقاولات والتصدير.',
    stats: [['٢٠٢٥', 'تأسيس الشركة'], ['٢٠٠٠', 'بداية خبرة الفريق في الأسمدة'], ['٣', 'مجالات عمل: كيماويات ومقاولات وتصدير']],
    aboutTitle: 'عن الشركة',
    about: [
      'مليفيرا للكيماويات والمقاولات والتصدير شركة مصرية تأسست عام ٢٠٢٥.',
      'خبرة فريقنا في مجال الأسمدة تمتد منذ نحو عام ٢٠٠٠، عملنا خلالها مع شركات أخرى، ومنها التصنيع لدى الغير. الشركة هي امتداد لهذه الخبرة تحت اسم واحد.',
    ],
    values: [['الأمانة', 'نلتزم بما نتفق عليه.'], ['الجودة', 'نهتم بالتفاصيل من الطلب للتسليم.'], ['الالتزام', 'مواعيد واضحة ومتابعة حتى التسليم.']],
    howTitle: 'طريقة العمل',
    how: [['١', 'الطلب', 'تحدد احتياجك وتتواصل معنا.'], ['٢', 'العرض', 'نرد عليك بعرض مناسب.'], ['٣', 'التوريد والتنفيذ', 'نجهز ونورد أو ننفذ حسب الاتفاق.'], ['٤', 'المتابعة', 'نتابع معك بعد التسليم.']],
    formTitle: 'ابعت طلبك',
    fName: 'الاسم', fPhone: 'رقم الهاتف', fMsg: 'تفاصيل الطلب', send: 'أرسل على واتساب',
    waText: (n, p, m) => `طلب جديد من موقع مليفيرا\nالاسم: ${n}\nالهاتف: ${p}\nالتفاصيل: ${m}`,
  },
  en: {
    nav: { about: 'About', fields: 'What we do', how: 'How we work', contact: 'Contact' },
    intro: 'An Egyptian company founded in 2025, backed by a team working in fertilizers since around 2000, in chemicals, contracting and export.',
    stats: [['2025', 'Company founded'], ['2000', 'Team experience in fertilizers since around'], ['3', 'Fields: chemicals, contracting, export']],
    aboutTitle: 'About the company',
    about: [
      'Mellifera for Chemicals, Contracting and Export is an Egyptian company founded in 2025.',
      'Our team has worked in the fertilizer field since around 2000, with other companies, including contract manufacturing for third parties. The company carries that experience forward under one name.',
    ],
    values: [['Integrity', 'We keep what we agree on.'], ['Quality', 'We care about the details from order to delivery.'], ['Commitment', 'Clear timelines and follow-up until delivery.']],
    howTitle: 'How we work',
    how: [['1', 'Request', 'Tell us what you need.'], ['2', 'Offer', 'We reply with a suitable offer.'], ['3', 'Supply and execution', 'We prepare and supply or execute as agreed.'], ['4', 'Follow-up', 'We follow up after delivery.']],
    formTitle: 'Send your request',
    fName: 'Name', fPhone: 'Phone', fMsg: 'Request details', send: 'Send on WhatsApp',
    waText: (n, p, m) => `New request from the Mellifera website\nName: ${n}\nPhone: ${p}\nDetails: ${m}`,
  },
};
