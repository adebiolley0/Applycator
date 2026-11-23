import type { Locale } from './locales.ts';

/**
 * Applycator's terminology in every language.
 *
 * One concept, one word, everywhere: in the app, in emails and in error messages. Translators
 * pick from here instead of choosing a synonym each time, and a test enforces it (check.ts):
 * when an English message uses a `strict` term, its translation must contain one of the
 * `forms` listed for that language (lower case; a form may be the start of a word, so
 * "bewerbung" also accepts "Bewerbungen" and "Bewerbungsfrist").
 *
 * `en` forms are matched as whole words in the English text. A term that is ambiguous in
 * English (for example "saved" is both a status and "your change was saved") is not strict;
 * it is still the word to use, but a person has to check it.
 */
export interface GlossaryTerm {
  id: string;
  /** What the word means in Applycator, so it is not translated as something else. */
  meaning: string;
  strict: boolean;
  forms: Record<Locale, string[]>;
  /** The word to use, as it appears in a label, in each language (first form, capitalised, if omitted). */
  preferred?: Partial<Record<Locale, string>>;
}

export const GLOSSARY: GlossaryTerm[] = [
  // ---------------------------------------------------------------- the main things
  {
    id: 'application',
    meaning: 'A job application: one role at one company, tracked from saved to outcome. Never a software application.',
    strict: true,
    forms: {
      en: ['application', 'applications'],
      fr: ['candidature'],
      de: ['bewerbung'],
      nl: ['sollicitatie'],
      es: ['candidatura'],
      it: ['candidatur'],
    },
    preferred: { fr: 'Candidature', de: 'Bewerbung', nl: 'Sollicitatie', es: 'Candidatura', it: 'Candidatura' },
  },
  {
    id: 'vault',
    meaning: 'The personal store of career facts and documents (experience, skills, CVs, answers).',
    strict: true,
    forms: { en: ['vault'], fr: ['coffre'], de: ['tresor'], nl: ['kluis'], es: ['bóveda'], it: ['cassaforte'] },
    preferred: { fr: 'Coffre', de: 'Tresor', nl: 'Kluis', es: 'Bóveda', it: 'Cassaforte' },
  },
  {
    id: 'entry',
    meaning: 'One fact in the vault: an experience, a skill, an accomplishment…',
    strict: true,
    forms: { en: ['entry', 'entries'], fr: ['fiche'], de: ['eintr'], nl: ['item'], es: ['entrada'], it: ['voce', 'voci'] },
    preferred: { fr: 'Fiche', de: 'Eintrag', nl: 'Item', es: 'Entrada', it: 'Voce' },
  },
  {
    id: 'requirement',
    meaning: 'Something a job posting asks for.',
    strict: true,
    forms: { en: ['requirement', 'requirements'], fr: ['exigence'], de: ['anforderung'], nl: ['eis'], es: ['requisito'], it: ['requisit'] },
    preferred: { fr: 'Exigence', de: 'Anforderung', nl: 'Eis', es: 'Requisito', it: 'Requisito' },
  },
  {
    id: 'must-have',
    meaning: 'A requirement the employer insists on.',
    strict: true,
    forms: { en: ['must-have', 'must-haves'], fr: ['indispensable'], de: ['muss-kriteri'], nl: ['vereist'], es: ['imprescindible'], it: ['indispensabil'] },
    preferred: { fr: 'Indispensable', de: 'Muss-Kriterium', nl: 'Vereist', es: 'Imprescindible', it: 'Indispensabile' },
  },
  {
    id: 'nice-to-have',
    meaning: 'A requirement that is a plus but not required.',
    strict: true,
    forms: { en: ['nice-to-have', 'nice-to-haves'], fr: ['souhaitable'], de: ['kann-kriteri'], nl: ['pluspunt'], es: ['deseable'], it: ['preferenzial'] },
    preferred: { fr: 'Souhaitable', de: 'Kann-Kriterium', nl: 'Pluspunt', es: 'Deseable', it: 'Preferenziale' },
  },
  {
    id: 'responsibility',
    meaning: 'What the job involves doing (a line from "What you will do").',
    strict: true,
    forms: { en: ['responsibility', 'responsibilities'], fr: ['responsabilit'], de: ['tätigkeit'], nl: ['verantwoordelijkhe'], es: ['responsabilidad'], it: ['responsabilità'] },
    preferred: { fr: 'Responsabilité', de: 'Tätigkeit', nl: 'Verantwoordelijkheid', es: 'Responsabilidad', it: 'Responsabilità' },
  },
  {
    id: 'logistics',
    meaning: 'Practical conditions: salary, location, work permit, notice period. Not transport.',
    strict: true,
    forms: { en: ['logistics'], fr: ['pratique'], de: ['rahmenbedingung'], nl: ['praktisch'], es: ['práctic'], it: ['pratic'] },
    preferred: { fr: 'Infos pratiques', de: 'Rahmenbedingungen', nl: 'Praktische zaken', es: 'Aspectos prácticos', it: 'Aspetti pratici' },
  },
  {
    id: 'evidence',
    meaning: 'Vault entries that show you meet a requirement.',
    strict: true,
    forms: { en: ['evidence'], fr: ['preuve'], de: ['nachweis'], nl: ['bewijs'], es: ['prueba'], it: ['prova', 'prove'] },
    preferred: { fr: 'Preuves', de: 'Nachweise', nl: 'Bewijs', es: 'Pruebas', it: 'Prove' },
  },
  {
    id: 'strength',
    meaning: 'How well you match a requirement: strong / weak / gap. The three ratings.',
    strict: false,
    forms: { en: ['strong', 'weak', 'gap'], fr: ['solide', 'faible', 'lacune'], de: ['stark', 'schwach', 'lücke'], nl: ['sterk', 'zwak', 'hiaat'], es: ['fuerte', 'débil', 'carencia'], it: ['forte', 'debole', 'lacuna'] },
  },
  {
    id: 'answer-bank',
    meaning: 'Saved, reusable answers to common application questions.',
    strict: true,
    forms: { en: ['answer bank'], fr: ['banque de réponses'], de: ['antwortsammlung'], nl: ['antwoordenbank'], es: ['banco de respuestas'], it: ['raccolta di risposte'] },
  },
  {
    id: 'inbox',
    meaning: 'Quick notes captured on the go, to be turned into entries later. Not an email inbox.',
    strict: true,
    forms: { en: ['inbox'], fr: ['à trier'], de: ['eingang'], nl: ['inbox'], es: ['bandeja'], it: ['da smistare'] },
    preferred: { fr: 'À trier', de: 'Eingang', nl: 'Inbox', es: 'Bandeja', it: 'Da smistare' },
  },
  {
    id: 'posting',
    meaning: 'The job advertisement.',
    strict: true,
    forms: { en: ['posting', 'postings', 'job post', 'job ad'], fr: ['annonce'], de: ['anzeige'], nl: ['vacature'], es: ['anuncio'], it: ['annunc'] },
    preferred: { fr: 'Annonce', de: 'Stellenanzeige', nl: 'Vacature', es: 'Anuncio', it: 'Annuncio' },
  },
  {
    id: 'company',
    meaning: 'The employer.',
    strict: true,
    forms: { en: ['company', 'companies'], fr: ['entreprise'], de: ['unternehmen'], nl: ['bedrijf', 'bedrijven'], es: ['empresa'], it: ['aziend'] },
  },
  {
    id: 'offer',
    meaning: 'A job offer (also a status). In Spanish and Italian keep "oferta"/"offerta" for this only; a posting is "anuncio"/"annuncio".',
    strict: false,
    forms: { en: ['offer', 'offers'], fr: ['offre'], de: ['angebot'], nl: ['aanbod'], es: ['oferta'], it: ['offert'] },
  },
  {
    id: 'cover-letter',
    meaning: 'The letter sent with an application.',
    strict: true,
    forms: { en: ['cover letter', 'cover letters'], fr: ['lettre de motivation', 'lettres de motivation'], de: ['anschreiben'], nl: ['motivatiebrie'], es: ['carta de presentación', 'cartas de presentación'], it: ['lettera di presentazione', 'lettere di presentazione'] },
  },
  {
    id: 'cv',
    meaning: 'Curriculum vitae / résumé.',
    strict: true,
    forms: { en: ['cv', 'cvs'], fr: ['cv'], de: ['lebenslauf', 'lebensläuf'], nl: ['cv'], es: ['cv', 'currículum'], it: ['cv', 'curriculum'] },
    preferred: { de: 'Lebenslauf' },
  },
  {
    id: 'interview',
    meaning: 'A conversation with the employer, any round.',
    strict: true,
    forms: { en: ['interview', 'interviews', 'interviewing'], fr: ['entretien'], de: ['gespräch'], nl: ['gesprek'], es: ['entrevista'], it: ['colloqui'] },
    preferred: { fr: 'Entretien', de: 'Gespräch', nl: 'Gesprek', es: 'Entrevista', it: 'Colloquio' },
  },
  {
    id: 'debrief',
    meaning: 'Your notes right after an interview: how it went, what was asked.',
    strict: true,
    forms: { en: ['debrief'], fr: ['bilan'], de: ['nachbereitung'], nl: ['terugblik'], es: ['valoración'], it: ['resoconto'] },
  },
  {
    id: 'follow-up',
    meaning: 'A message to the company after a silence, to ask where things stand.',
    strict: true,
    forms: { en: ['follow-up', 'follow-ups', 'follow up'], fr: ['relance', 'relancer'], de: ['nachfass'], nl: ['opvolg'], es: ['seguimiento'], it: ['solleci'] },
  },
  {
    id: 'thank-you',
    meaning: 'A thank-you message after an interview.',
    strict: true,
    forms: { en: ['thank-you'], fr: ['remerciement'], de: ['dank'], nl: ['bedank'], es: ['agradec'], it: ['ringrazi'] },
  },
  {
    id: 'deadline',
    meaning: 'The last day to apply.',
    strict: true,
    forms: { en: ['deadline', 'deadlines'], fr: ['date limite', 'dates limites'], de: ['frist'], nl: ['deadline', 'uiterste'], es: ['fecha límite', 'fechas límite'], it: ['scadenz'] },
  },
  {
    id: 'needs-attention',
    meaning: 'The agenda of things due: deadlines, follow-ups, interviews, tasks.',
    strict: true,
    forms: { en: ['needs attention'], fr: ['à traiter'], de: ['zu erledigen'], nl: ['aandacht nodig'], es: ['requiere atención'], it: ['da fare'] },
  },
  {
    id: 'timeline',
    meaning: 'The automatic history of an application.',
    strict: true,
    forms: { en: ['timeline'], fr: ['historique'], de: ['verlauf'], nl: ['tijdlijn'], es: ['historial'], it: ['cronologia'] },
  },
  {
    id: 'task',
    meaning: 'A to-do of your own, attached to an application.',
    strict: true,
    forms: { en: ['task', 'tasks'], fr: ['tâche'], de: ['aufgabe'], nl: ['taak', 'taken'], es: ['tarea'], it: ['attività'] },
  },
  {
    id: 'note',
    meaning: 'A free-text note.',
    strict: true,
    forms: { en: ['note', 'notes'], fr: ['note'], de: ['notiz'], nl: ['notitie'], es: ['nota'], it: ['nota', 'note'] },
  },
  {
    id: 'reminder',
    meaning: 'A notification the app schedules for you.',
    strict: true,
    forms: { en: ['reminder', 'reminders'], fr: ['rappel'], de: ['erinnerung'], nl: ['herinnering'], es: ['recordatorio'], it: ['promemoria'] },
  },
  {
    id: 'draft',
    meaning: 'Text not sent yet; also a status of an item to submit.',
    strict: true,
    forms: { en: ['draft', 'drafts', 'drafted'], fr: ['brouillon'], de: ['entwurf', 'entwürf'], nl: ['concept'], es: ['borrador'], it: ['bozz'] },
  },
  {
    id: 'version',
    meaning: 'A named, saved state of a draft.',
    strict: true,
    forms: { en: ['version', 'versions'], fr: ['version'], de: ['version'], nl: ['versie'], es: ['versión', 'versiones'], it: ['version'] },
  },
  {
    id: 'template',
    meaning: 'An email template with placeholders.',
    strict: true,
    forms: { en: ['template', 'templates'], fr: ['modèle'], de: ['vorlage'], nl: ['sjabloon', 'sjablonen'], es: ['plantilla'], it: ['modell'] },
  },
  {
    id: 'insights',
    meaning: 'The statistics screen.',
    strict: true,
    forms: { en: ['insights'], fr: ['statistiques'], de: ['statistik'], nl: ['inzicht'], es: ['estadísticas'], it: ['statistiche'] },
  },
  {
    id: 'settings',
    meaning: 'The settings screen.',
    strict: true,
    forms: { en: ['settings'], fr: ['paramètres'], de: ['einstellungen'], nl: ['instellingen'], es: ['ajustes'], it: ['impostazioni'] },
  },

  // ---------------------------------------------------------------- accounts
  {
    id: 'account',
    meaning: 'An Applycator account.',
    strict: true,
    forms: { en: ['account', 'accounts'], fr: ['compte'], de: ['konto', 'konten'], nl: ['account'], es: ['cuenta'], it: ['account'] },
  },
  {
    id: 'sign-in',
    meaning: 'Signing in (logging in).',
    strict: true,
    forms: {
      en: ['sign in', 'signed in', 'signing in', 'sign-in', 'sign-ins'],
      fr: ['connect', 'connexion'],
      de: ['anmeld', 'angemeldet', 'meldest dich', 'melde dich'],
      nl: ['inlog', 'ingelogd', 'log in', 'logt in', 'logde in'],
      es: ['sesión', 'inicia', 'iniciar'],
      it: ['accedi', 'accesso', 'accedere', 'accesso effettuato', 'accede'],
    },
  },
  {
    id: 'sign-out',
    meaning: 'Signing out (logging out).',
    strict: true,
    forms: {
      en: ['sign out', 'signed out', 'signing out', 'sign-out'],
      fr: ['déconnect'],
      de: ['abmeld', 'abgemeldet', 'meldest dich ab', 'melde dich ab'],
      nl: ['uitlog', 'uitgelogd', 'log uit', 'logt uit', 'afgemeld'],
      es: ['cerrar sesión', 'cierra sesión', 'cierre de sesión', 'sesión cerrada', 'cerrado la sesión', 'cerrado sesión', 'cerrará la sesión', 'se cerrará la sesión', 'cerrar la sesión'],
      it: ['esci', 'uscit', 'disconness', 'disconnett', 'uscire'],
    },
  },
  {
    id: 'password',
    meaning: 'Account password.',
    strict: true,
    forms: { en: ['password', 'passwords'], fr: ['mot de passe', 'mots de passe'], de: ['passw'], nl: ['wachtwoord'], es: ['contraseña'], it: ['password'] },
  },
  {
    id: 'device',
    meaning: 'A phone, tablet or computer (browser) signed in to the account.',
    strict: true,
    forms: { en: ['device', 'devices'], fr: ['appareil'], de: ['gerät'], nl: ['apparaat', 'apparaten'], es: ['dispositivo'], it: ['dispositiv'] },
  },
  {
    id: 'sync',
    meaning: 'Keeping devices in step through the server.',
    strict: true,
    forms: { en: ['sync', 'synced', 'syncing', 'synchronise'], fr: ['synchronis'], de: ['synchronis', 'synchron'], nl: ['synchronis', 'gesynchroniseerd', 'sync'], es: ['sincroniz'], it: ['sincronizz'] },
  },
  {
    id: 'email',
    meaning: 'Email (the medium) and email address.',
    strict: true,
    forms: { en: ['email', 'emails', 'e-mail'], fr: ['e-mail', 'courriel', 'adresse'], de: ['e-mail'], nl: ['e-mail'], es: ['correo', 'e-mail'], it: ['email', 'e-mail'] },
  },
  {
    id: 'ai',
    meaning: 'Artificial intelligence features.',
    strict: true,
    forms: { en: ['ai'], fr: ['ia'], de: ['ki'], nl: ['ai'], es: ['ia'], it: ['ia'] },
  },
  {
    id: 'api-key',
    meaning: 'The key for an AI provider, typed in by the person.',
    strict: true,
    forms: { en: ['api key', 'api keys'], fr: ['clé'], de: ['schlüssel'], nl: ['sleutel'], es: ['clave'], it: ['chiave', 'chiavi'] },
  },
];

/** House style per language: how to address the person, quotes, and small conventions. */
export const STYLE: Record<Locale, string> = {
  en: 'Plain, friendly, sentence case. "You". British spelling is fine where the source uses it.',
  fr: 'Vouvoiement ("vous"). Majuscule uniquement au premier mot des libellés. Espace insécable avant « : ; ? ! » et à l’intérieur des « guillemets ». Apostrophe typographique ’.',
  de: 'Duzen ("du", "dein"), wie in modernen Apps üblich. Substantive groß, sonst Satzanfang groß. Anführungszeichen „so“. Keine Anglizismen, wo es ein gängiges deutsches Wort gibt.',
  nl: 'Je/jij-vorm. Hoofdletter alleen aan het begin. Aanhalingstekens ‘zo’. Samenstellingen aan elkaar (e-mailadres, wachtwoordherstel).',
  es: 'Tuteo ("tú"). Mayúscula solo al principio. Signos de apertura ¿ ¡. Comillas «así».',
  it: 'Del "tu". Maiuscola solo all’inizio. Virgolette «così». Apostrofo tipografico ’.',
};
