export type AppLanguage = "fr" | "en" | "ar";

export function getDirection(lang: AppLanguage): "ltr" | "rtl" {
  return lang === "ar" ? "rtl" : "ltr";
}

export const dictionaries = {
  fr: {
    nav: {
      dashboard: "Tableau de bord",
      company: "Profil entreprise",
      clients: "Clients & Fournisseurs",
      documents: "Documents",
      declarations: "Impôts & Déclarations",
      payments: "Paiements",
      invoices: "Devis & Factures",
      administration: "Historique administratif",
      reminders: "Rappels & Calendrier",
      reports: "Rapports PDF",
      settings: "Paramètres",
    },
    common: {
      searchPlaceholder: "Rechercher dans Company Hub... (⌘K)",
      save: "Enregistrer",
      cancel: "Annuler",
      delete: "Supprimer",
      edit: "Modifier",
      create: "Créer",
      upload: "Importer",
      download: "Télécharger",
      preview: "Aperçu",
      loading: "Chargement...",
      noResults: "Aucun résultat trouvé",
      verified: "Vérifié",
      unverified: "Non vérifié",
      signOut: "Se déconnecter",
    },
  },
  en: {
    nav: {
      dashboard: "Dashboard",
      company: "Company Profile",
      clients: "Clients & Suppliers",
      documents: "Documents",
      declarations: "Tax & Declarations",
      payments: "Payments",
      invoices: "Quotes & Invoices",
      administration: "Administrative History",
      reminders: "Reminders & Calendar",
      reports: "Reports",
      settings: "Settings",
    },
    common: {
      searchPlaceholder: "Search Company Hub... (⌘K)",
      save: "Save",
      cancel: "Cancel",
      delete: "Delete",
      edit: "Edit",
      create: "Create",
      upload: "Upload",
      download: "Download",
      preview: "Preview",
      loading: "Loading...",
      noResults: "No results found",
      verified: "Verified",
      unverified: "Unverified",
      signOut: "Sign out",
    },
  },
  ar: {
    nav: {
      dashboard: "لوحة القيادة",
      company: "ملف الشركة",
      clients: "العملاء والموردون",
      documents: "الوثائق",
      declarations: "الضرائب والتصريحات",
      payments: "المدفوعات",
      invoices: "عروض الأسعار والفواتير",
      administration: "السجل الإداري",
      reminders: "التذكيرات والتقويم",
      reports: "التقارير",
      settings: "الإعدادات",
    },
    common: {
      searchPlaceholder: "البحث في Company Hub... (⌘K)",
      save: "حفظ",
      cancel: "إلغاء",
      delete: "حذف",
      edit: "تعديل",
      create: "إنشاء",
      upload: "رفع",
      download: "تحميل",
      preview: "معاينة",
      loading: "جاري التحميل...",
      noResults: "لم يتم العثور على نتائج",
      verified: "موثق",
      unverified: "غير موثق",
      signOut: "تسجيل الخروج",
    },
  },
} as const;

export function getDictionary(lang: string | undefined) {
  if (lang === "en") return dictionaries.en;
  if (lang === "ar") return dictionaries.ar;
  return dictionaries.fr;
}
