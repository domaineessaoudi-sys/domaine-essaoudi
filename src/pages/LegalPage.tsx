import React from 'react';
import { Shield, FileText, Cookie, ArrowLeft } from 'lucide-react';
import { useApp } from '../context/AppContext';

export type LegalPageType = 'mentions' | 'privacy' | 'cookies';

interface LegalPageProps {
  type: LegalPageType;
}

export function LegalPage({ type }: LegalPageProps) {
  const { lang, navigate } = useApp();
  const isAr = lang === 'ar';
  const isEn = lang === 'en';

  const content = {
    mentions: {
      icon: FileText,
      title: isAr ? 'الإشعارات القانونية' : isEn ? 'Legal Notice' : 'Mentions légales',
      subtitle: isAr
        ? 'معلومات حول ناشر الموقع والملكية الفكرية.'
        : isEn
          ? 'Information about the website publisher and intellectual property.'
          : 'Informations relatives à l’éditeur du site et à la propriété intellectuelle.',
      sections: [
        {
          heading: isAr ? '1. ناشر الموقع' : isEn ? '1. Website Publisher' : '1. Éditeur du site',
          body: isAr
            ? 'يتم نشر هذا الموقع من طرف Domaine Essaoudi، مزرعة فلاحية متخصصة في إنتاج الخضروات العضوية، زيت الزيتون البكر الممتاز (الحوزية) والدواجن البلدية في منطقة الشاوية، المغرب.'
            : isEn
              ? 'This website is published by Domaine Essaoudi, an agricultural estate specializing in organic vegetables, extra virgin olive oil (Haouzia), and free-range Beldi poultry in the Chaouia region, Morocco.'
              : 'Le présent site est édité par Domaine Essaoudi, exploitation agricole spécialisée dans la production de légumes bio, d’huile d’olive vierge extra (Haouzia) et de poulet Beldi dans la région de Chaouia, Maroc.',
        },
        {
          heading: isAr ? '2. الاتصال' : isEn ? '2. Contact' : '2. Contact',
          body: isAr
            ? 'لأي استفسار، يمكنكم التواصل معنا عبر صفحة الاتصال أو عبر الهاتف والبريد الإلكتروني المذكورين في أسفل الصفحة.'
            : isEn
              ? 'For any inquiries, you may contact us via our Contact page or using the phone number and email address listed in the footer.'
              : 'Pour toute question ou réclamation, vous pouvez nous contacter via la page Contact ou par téléphone et e-mail aux coordonnées indiquées en pied de page.',
        },
        {
          heading: isAr ? '3. الملكية الفكرية' : isEn ? '3. Intellectual Property' : '3. Propriété intellectuelle',
          body: isAr
            ? 'جميع المحتويات (النصوص، الصور، الشعارات، العلامات التجارية) محمية بموجب حقوق الملكية الفكرية. يُمنع أي نسخ أو استغلال دون إذن مسبق.'
            : isEn
              ? 'All content on this site (texts, images, logos, trademarks) is protected by intellectual property laws. Any reproduction without prior authorization is prohibited.'
              : 'L’ensemble des contenus présents sur ce site (textes, photographies, logos, visuels) est protégé par le droit de la propriété intellectuelle. Toute reproduction sans autorisation préalable est interdite.',
        },
      ],
    },
    privacy: {
      icon: Shield,
      title: isAr ? 'سياسة الخصوصية' : isEn ? 'Privacy Policy' : 'Confidentialité',
      subtitle: isAr
        ? 'كيف نجمع ونحمي بياناتكم الشخصية.'
        : isEn
          ? 'How we collect, use, and protect your personal data.'
          : 'Comment nous collectons, utilisons et protégeons vos données personnelles.',
      sections: [
        {
          heading: isAr ? '1. البيانات المجمعة' : isEn ? '1. Data Collected' : '1. Données collectées',
          body: isAr
            ? 'عند تقديم طلب أو إرسال رسالة، نجمع فقط المعلومات الضرورية لمعالجة طلبكم: الاسم، رقم الهاتف، عنوان التوصيل، والمدينة.'
            : isEn
              ? 'When you place an order or send a message, we only collect the information necessary to process your request: name, phone number, delivery address, and city.'
              : 'Lors d’une commande ou d’une prise de contact, nous collectons uniquement les données nécessaires au traitement de votre demande : nom, numéro de téléphone, adresse de livraison et ville.',
        },
        {
          heading: isAr ? '2. استخدام البيانات' : isEn ? '2. Use of Data' : '2. Utilisation des données',
          body: isAr
            ? 'تُستخدم بياناتكم حصرياً لتحضير الطلبات وتوصيلها والتواصل معكم بخصوصها. لا نبيع ولا نشارك بياناتكم مع أطراف ثالثة لأغراض تجارية.'
            : isEn
              ? 'Your data is used exclusively to prepare and deliver your orders and communicate with you about them. We never sell or share your personal data with third parties for commercial purposes.'
              : 'Vos données sont utilisées exclusivement pour la préparation, la livraison et le suivi de vos commandes. Elles ne sont jamais vendues ni cédées à des tiers à des fins commerciales.',
        },
        {
          heading: isAr ? '3. حقوقكم' : isEn ? '3. Your Rights' : '3. Vos droits',
          body: isAr
            ? 'وفقاً للقانون 09-08 المتعلق بحماية الأشخاص الذاتيين تجاه معالجة المعطيات ذات الطابع الشخصي، يحق لكم الاطلاع على بياناتكم أو تصحيحها أو حذفها في أي وقت.'
            : isEn
              ? 'In accordance with applicable data protection laws (Moroccan Law 09-08), you have the right to access, rectify, or delete your personal data at any time by contacting us.'
              : 'Conformément à la loi n° 09-08 relative à la protection des personnes physiques à l’égard du traitement des données à caractère personnel, vous disposez d’un droit d’accès, de rectification et de suppression de vos données en nous contactant.',
        },
      ],
    },
    cookies: {
      icon: Cookie,
      title: isAr ? 'إدارة ملفات تعريف الارتباط' : isEn ? 'Cookie Management' : 'Gestion des cookies',
      subtitle: isAr
        ? 'معلومات حول ملفات تعريف الارتباط وتفضيلات التصفح.'
        : isEn
          ? 'Information about cookies and your browsing preferences.'
          : 'Informations sur les cookies utilisés et la gestion de vos préférences.',
      sections: [
        {
          heading: isAr ? '1. ما هي ملفات تعريف الارتباط؟' : isEn ? '1. What are cookies?' : '1. Qu’est-ce qu’un cookie ?',
          body: isAr
            ? 'ملفات تعريف الارتباط هي ملفات نصية صغيرة تُحفظ في متصفحكم لتحسين تجربة التصفح وحفظ سلة التسوق واللغة المختارة.'
            : isEn
              ? 'Cookies and local storage entries are small data files stored in your browser to improve your experience, such as remembering your shopping cart and selected language.'
              : 'Les cookies et données de stockage local sont de petits fichiers enregistrés dans votre navigateur afin d’améliorer votre expérience, notamment pour mémoriser votre panier et votre langue préférée.',
        },
        {
          heading: isAr ? '2. الملفات الضرورية' : isEn ? '2. Essential Cookies' : '2. Cookies strictement nécessaires',
          body: isAr
            ? 'يستخدم موقعنا فقط ملفات التخزين الضرورية لتشغيل سلة التسوق، وتفضيل اللغة، وجلسة الإدارة.'
            : isEn
              ? 'Our website only uses essential storage required for core functionality: shopping cart state, language preference, and admin session authentication.'
              : 'Notre site utilise uniquement des traceurs strictement nécessaires au bon fonctionnement du service : sauvegarde du panier, choix de la langue et session d’administration.',
        },
        {
          heading: isAr ? '3. التحكم في التفضيلات' : isEn ? '3. Managing Preferences' : '3. Gérer vos préférences',
          body: isAr
            ? 'يمكنكم في أي وقت مسح أو تعطيل ملفات تعريف الارتباط من إعدادات متصفحكم.'
            : isEn
              ? 'You can clear or disable cookies at any time through your browser settings.'
              : 'Vous pouvez à tout moment supprimer ou désactiver les cookies directement depuis les paramètres de votre navigateur.',
        },
      ],
    },
  }[type];

  const Icon = content.icon;

  return (
    <div className="min-h-screen bg-[#FAF7F2] py-12 sm:py-16">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#1B6B3A] hover:text-[#155730] mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{isAr ? 'العودة إلى الرئيسية' : isEn ? 'Back to Home' : 'Retour à l’accueil'}</span>
        </button>

        <div className="bg-white rounded-2xl border border-[#E6DFD3] p-6 sm:p-10 shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-[#EAF4EE] text-[#1B6B3A] flex items-center justify-center shrink-0">
              <Icon className="w-5 h-5" aria-hidden="true" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F1B16]">{content.title}</h1>
          </div>
          <p className="text-sm sm:text-base text-[#5E5448] mb-8">{content.subtitle}</p>

          <div className="space-y-6">
            {content.sections.map((sec) => (
              <section key={sec.heading} className="space-y-2">
                <h2 className="text-base sm:text-lg font-bold text-[#1F1B16]">{sec.heading}</h2>
                <p className="text-sm sm:text-base text-[#4A4238] leading-relaxed">{sec.body}</p>
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
