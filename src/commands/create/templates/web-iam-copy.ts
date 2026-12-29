import type { SupportedLocale } from '../../../workspace/locales.js'
import type { Feature, Features } from '../questions/features.js'
import { HISTORY_LABEL, hasHistory } from './audit-copy.js'
import {
  CHANGE_EMAIL,
  CHANGE_IDENTIFIER,
  CODE_HINT,
  INVITATION_USE_CODE,
  identifierWords,
  PEOPLE_SEARCH_PLACEHOLDER,
  PHONE_COPY,
  PHONE_INVALID,
  PHONE_LABEL,
  PHONE_PLACEHOLDER,
  RESET_DESCRIPTION,
  verifiedContactWords,
} from './contact-copy.js'
import type { Copy, CopyTree } from './i18n.js'
import {
  contactWords,
  copyFor,
  INVITED_CONTACTS,
  wordsWhen,
  wordsWith,
  wordsWithout,
} from './web-copy-conditions.js'
import { hasCompany, isSecuredAudience } from './web-screens.js'

// turystack-proof:pattern-data — this file holds the words of the IAM
// management screens, every locale side by side.

const CANCEL: Copy = {
  de: 'Abbrechen',
  en: 'Cancel',
  es: 'Cancelar',
  fr: 'Annuler',
  it: 'Annulla',
  'pt-br': 'Cancelar',
}

const EMAIL: Copy = {
  de: 'E-Mail-Adresse',
  en: 'Email',
  es: 'Correo electrónico',
  fr: 'Adresse e-mail',
  it: 'Indirizzo email',
  'pt-br': 'E-mail',
}

const PASSWORD_HINT: Copy = {
  de: 'Mindestens 10 Zeichen, schwer zu erraten: keine gängigen Wörter, Folgen oder Wiederholungen.',
  en: 'At least 10 characters, hard to guess: no common words, sequences or repeats.',
  es: 'Al menos 10 caracteres, difícil de adivinar: sin palabras comunes, secuencias ni repeticiones.',
  fr: 'Au moins 10 caractères, difficiles à deviner : pas de mots courants, de suites ni de répétitions.',
  it: 'Almeno 10 caratteri, difficili da indovinare: niente parole comuni, sequenze o ripetizioni.',
  'pt-br':
    'Pelo menos 10 caracteres, difícil de adivinhar: sem palavras comuns, sequências ou repetições.',
}

const CODE_INVALID: Copy = {
  de: 'Geben Sie die sechs Ziffern des Codes ein.',
  en: 'Enter the six digits of the code.',
  es: 'Introduce los seis dígitos del código.',
  fr: 'Saisissez les six chiffres du code.',
  it: 'Inserisci le sei cifre del codice.',
  'pt-br': 'Informe os seis dígitos do código.',
}

const CODE_LABEL: Copy = {
  de: 'Code',
  en: 'Code',
  es: 'Código',
  fr: 'Code',
  it: 'Codice',
  'pt-br': 'Código',
}

export const RESEND_CODE: Copy = {
  de: 'Neuen Code senden',
  en: 'Send a new code',
  es: 'Enviar un código nuevo',
  fr: 'Envoyer un nouveau code',
  it: 'Invia un nuovo codice',
  'pt-br': 'Enviar um novo código',
}

/** The resend while its countdown runs: the countdown is the reason it waits. */
export const RESEND_CODE_IN: Copy = {
  de: 'Neuen Code senden in {time}',
  en: 'Send a new code in {time}',
  es: 'Enviar un código nuevo en {time}',
  fr: 'Envoyer un nouveau code dans {time}',
  it: 'Invia un nuovo codice tra {time}',
  'pt-br': 'Enviar um novo código em {time}',
}

/** What a person without a password signs in with instead, of what the project has. */
const NO_PASSWORD: Copy = wordsWith(
  'sign_in_social',
  wordsWith(
    'sign_in_code',
    {
      de: 'Sie melden sich mit einem Code oder einem Anbieter an. Legen Sie ein Passwort fest, um es ebenfalls zu nutzen.',
      en: 'You sign in with a code or a provider. Set a password to use it too.',
      es: 'Entras con un código o un proveedor. Define una contraseña para usarla también.',
      fr: 'Vous vous connectez avec un code ou un fournisseur. Définissez un mot de passe pour l’utiliser aussi.',
      it: 'Accedi con un codice o un provider. Imposta una password per usare anche quella.',
      'pt-br':
        'Você entra com um código ou um provedor. Defina uma senha para usá-la também.',
    },
    {
      de: 'Sie melden sich mit einem Anbieter an. Legen Sie ein Passwort fest, um es ebenfalls zu nutzen.',
      en: 'You sign in with a provider. Set a password to use it too.',
      es: 'Entras con un proveedor. Define una contraseña para usarla también.',
      fr: 'Vous vous connectez avec un fournisseur. Définissez un mot de passe pour l’utiliser aussi.',
      it: 'Accedi con un provider. Imposta una password per usare anche quella.',
      'pt-br':
        'Você entra com um provedor. Defina uma senha para usá-la também.',
    },
  ),
  wordsWith(
    'sign_in_code',
    {
      de: 'Sie melden sich mit einem Code an. Legen Sie ein Passwort fest, um es ebenfalls zu nutzen.',
      en: 'You sign in with a code. Set a password to use it too.',
      es: 'Entras con un código. Define una contraseña para usarla también.',
      fr: 'Vous vous connectez avec un code. Définissez un mot de passe pour l’utiliser aussi.',
      it: 'Accedi con un codice. Imposta una password per usare anche quella.',
      'pt-br': 'Você entra com um código. Defina uma senha para usá-la também.',
    },
    {
      de: 'Sie haben noch kein Passwort. Legen Sie eins fest, um sich damit anzumelden.',
      en: 'You have no password yet. Set one to sign in with it.',
      es: 'Aún no tienes contraseña. Define una para entrar con ella.',
      fr: 'Vous n’avez pas encore de mot de passe. Définissez-en un pour vous connecter.',
      it: 'Non hai ancora una password. Impostane una per accedere.',
      'pt-br': 'Você ainda não tem senha. Defina uma para entrar com ela.',
    },
  ),
)

/**
 * The person's own security, on the profile of every audience that has it:
 * the password, the contacts to verify and the sessions signed in.
 */
export const SECURITY_COPY: CopyTree = {
  contact: wordsWith('email_verification', {
    email: EMAIL,
    emailDescription: {
      de: 'Bestätigen Sie, dass Sie unter dieser Adresse erreichbar sind, damit Wiederherstellungscodes und Sicherheitshinweise ankommen.',
      en: 'Confirm this address reaches you, so recovery codes and security notices arrive.',
      es: 'Confirma que esta dirección te llega, para recibir códigos de recuperación y avisos de seguridad.',
      fr: 'Confirmez que cette adresse vous parvient, pour recevoir les codes de récupération et les avis de sécurité.',
      it: 'Conferma che questo indirizzo ti raggiunge, per ricevere i codici di recupero e gli avvisi di sicurezza.',
      'pt-br':
        'Confirme que este endereço chega até você, para receber códigos de recuperação e avisos de segurança.',
    },
    emailTitle: {
      de: 'Bestätigen Sie Ihre E-Mail-Adresse',
      en: 'Verify your email',
      es: 'Verifica tu correo electrónico',
      fr: 'Vérifiez votre adresse e-mail',
      it: 'Verifica la tua email',
      'pt-br': 'Verifique seu e-mail',
    },
    emailVerified: {
      de: 'Ihre E-Mail-Adresse ist bestätigt',
      en: 'Your email is verified',
      es: 'Tu correo electrónico está verificado',
      fr: 'Votre adresse e-mail est vérifiée',
      it: 'La tua email è verificata',
      'pt-br': 'Seu e-mail foi verificado',
    },
    emailVerifiedDescription: {
      de: 'Wiederherstellungscodes und Sicherheitshinweise erreichen Sie hier.',
      en: 'Recovery codes and security notices will reach you here.',
      es: 'Los códigos de recuperación y los avisos de seguridad te llegarán aquí.',
      fr: 'Les codes de récupération et les avis de sécurité vous parviendront ici.',
      it: 'I codici di recupero e gli avvisi di sicurezza ti arriveranno qui.',
      'pt-br':
        'Códigos de recuperação e avisos de segurança chegam a você aqui.',
    },
    highlights: {
      notices: {
        de: 'Erfahren Sie es, wenn sich Ihre Anmeldeadresse ändert',
        en: 'Hear about it when your sign-in email changes',
        es: 'Entérate cuando cambie tu correo de acceso',
        fr: 'Soyez informé quand votre adresse de connexion change',
        it: 'Ricevi un avviso quando la tua email di accesso cambia',
        'pt-br': 'Saiba quando seu e-mail de acesso for alterado',
      },
      recover: {
        de: 'Melden Sie sich mit einem Code an, wenn Sie Ihr Passwort vergessen',
        en: 'Get back in with a code if you forget your password',
        es: 'Vuelve a entrar con un código si olvidas tu contraseña',
        fr: 'Reconnectez-vous avec un code si vous oubliez votre mot de passe',
        it: 'Rientra con un codice se dimentichi la password',
        'pt-br': 'Volte a entrar com um código se esquecer sua senha',
      },
    },
    notSent: {
      de: 'Der Code wurde nicht gesendet',
      en: 'The code was not sent',
      es: 'El código no se envió',
      fr: 'Le code n’a pas été envoyé',
      it: 'Il codice non è stato inviato',
      'pt-br': 'O código não foi enviado',
    },
    notVerified: {
      de: 'Der Kontakt wurde nicht bestätigt',
      en: 'The contact was not verified',
      es: 'El contacto no se verificó',
      fr: 'Le contact n’a pas été vérifié',
      it: 'Il contatto non è stato verificato',
      'pt-br': 'O contato não foi verificado',
    },
    submit: {
      de: 'Bestätigen',
      en: 'Verify',
      es: 'Verificar',
      fr: 'Vérifier',
      it: 'Verifica',
      'pt-br': 'Verificar',
    },
    unverified: {
      de: 'Nicht bestätigt',
      en: 'Not verified',
      es: 'Sin verificar',
      fr: 'Non vérifié',
      it: 'Non verificato',
      'pt-br': 'Não verificado',
    },
    verified: {
      de: 'Bestätigt',
      en: 'Verified',
      es: 'Verificado',
      fr: 'Vérifié',
      it: 'Verificato',
      'pt-br': 'Verificado',
    },
    verify: {
      de: 'Bestätigen',
      en: 'Verify',
      es: 'Verificar',
      fr: 'Vérifier',
      it: 'Verifica',
      'pt-br': 'Verificar',
    },
    verifyEmail: {
      de: 'E-Mail-Adresse bestätigen',
      en: 'Verify your email',
      es: 'Verificar tu correo electrónico',
      fr: 'Vérifier votre adresse e-mail',
      it: 'Verifica la tua email',
      'pt-br': 'Verificar seu e-mail',
    },
  }),
  password: wordsWith('sign_in_password', {
    cancel: CANCEL,
    change: {
      de: 'Passwort ändern',
      en: 'Change password',
      es: 'Cambiar contraseña',
      fr: 'Modifier le mot de passe',
      it: 'Modifica password',
      'pt-br': 'Alterar senha',
    },
    confirmation: {
      de: 'Neues Passwort wiederholen',
      en: 'Repeat the new password',
      es: 'Repite la nueva contraseña',
      fr: 'Répétez le nouveau mot de passe',
      it: 'Ripeti la nuova password',
      'pt-br': 'Repita a nova senha',
    },
    current: {
      de: 'Aktuelles Passwort',
      en: 'Current password',
      es: 'Contraseña actual',
      fr: 'Mot de passe actuel',
      it: 'Password attuale',
      'pt-br': 'Senha atual',
    },
    description: {
      de: 'Eine Änderung meldet Sie überall sonst ab.',
      en: 'Changing it signs you out everywhere else.',
      es: 'Cambiarla cierra tu sesión en todos los demás lugares.',
      fr: 'Le modifier vous déconnecte partout ailleurs.',
      it: 'Se la cambi, esci da tutti gli altri dispositivi.',
      'pt-br': 'Alterá-la encerra sua sessão em todos os outros lugares.',
    },
    dialog: {
      de: 'Alle anderen Sitzungen werden beendet, sobald es geändert ist.',
      en: 'Every other session is signed out once it changes.',
      es: 'Todas las demás sesiones se cierran al cambiarla.',
      fr: 'Toutes les autres sessions sont fermées dès qu’il change.',
      it: 'Tutte le altre sessioni vengono chiuse quando cambia.',
      'pt-br': 'Todas as outras sessões são encerradas quando ela muda.',
    },
    hint: PASSWORD_HINT,
    label: {
      de: 'Passwort',
      en: 'Password',
      es: 'Contraseña',
      fr: 'Mot de passe',
      it: 'Password',
      'pt-br': 'Senha',
    },
    mismatch: {
      de: 'Die beiden Passwörter stimmen nicht überein.',
      en: 'The two passwords are not the same.',
      es: 'Las dos contraseñas no coinciden.',
      fr: 'Les deux mots de passe ne sont pas identiques.',
      it: 'Le due password non coincidono.',
      'pt-br': 'As duas senhas não são iguais.',
    },
    new: {
      de: 'Neues Passwort',
      en: 'New password',
      es: 'Nueva contraseña',
      fr: 'Nouveau mot de passe',
      it: 'Nuova password',
      'pt-br': 'Nova senha',
    },
    none: NO_PASSWORD,
    notSaved: {
      de: 'Ihr Passwort wurde nicht geändert',
      en: 'Your password was not changed',
      es: 'Tu contraseña no se cambió',
      fr: 'Votre mot de passe n’a pas été modifié',
      it: 'La tua password non è stata modificata',
      'pt-br': 'Sua senha não foi alterada',
    },
    saved: {
      de: 'Ihr Passwort wurde geändert',
      en: 'Your password was changed',
      es: 'Tu contraseña se cambió',
      fr: 'Votre mot de passe a été modifié',
      it: 'La tua password è stata modificata',
      'pt-br': 'Sua senha foi alterada',
    },
    set: {
      de: 'Passwort festlegen',
      en: 'Set a password',
      es: 'Definir contraseña',
      fr: 'Définir un mot de passe',
      it: 'Imposta una password',
      'pt-br': 'Definir senha',
    },
    setDialog: {
      de: 'Alle anderen Sitzungen werden beendet, sobald es festgelegt ist.',
      en: 'Every other session is signed out once it is set.',
      es: 'Todas las demás sesiones se cierran al definirla.',
      fr: 'Toutes les autres sessions sont fermées dès qu’il est défini.',
      it: 'Tutte le altre sessioni vengono chiuse quando viene impostata.',
      'pt-br': 'Todas as outras sessões são encerradas quando ela é definida.',
    },
    setSaved: {
      de: 'Ihr Passwort wurde festgelegt',
      en: 'Your password was set',
      es: 'Tu contraseña se definió',
      fr: 'Votre mot de passe a été défini',
      it: 'La tua password è stata impostata',
      'pt-br': 'Sua senha foi definida',
    },
    setTitle: {
      de: 'Legen Sie ein Passwort fest',
      en: 'Set a password',
      es: 'Define una contraseña',
      fr: 'Définissez un mot de passe',
      it: 'Imposta una password',
      'pt-br': 'Defina uma senha',
    },
    submit: {
      de: 'Passwort ändern',
      en: 'Change password',
      es: 'Cambiar contraseña',
      fr: 'Modifier le mot de passe',
      it: 'Modifica password',
      'pt-br': 'Alterar senha',
    },
    title: {
      de: 'Ändern Sie Ihr Passwort',
      en: 'Change your password',
      es: 'Cambia tu contraseña',
      fr: 'Modifiez votre mot de passe',
      it: 'Modifica la tua password',
      'pt-br': 'Altere sua senha',
    },
  }),
  sessions: {
    alone: {
      de: 'Keine andere Sitzung ist aktiv.',
      en: 'No other session is signed in.',
      es: 'No hay otra sesión iniciada.',
      fr: 'Aucune autre session n’est active.',
      it: 'Nessun’altra sessione è attiva.',
      'pt-br': 'Nenhuma outra sessão está ativa.',
    },
    empty: {
      de: 'Keine aktive Sitzung',
      en: 'No session is signed in',
      es: 'No hay sesiones iniciadas',
      fr: 'Aucune session active',
      it: 'Nessuna sessione attiva',
      'pt-br': 'Nenhuma sessão ativa',
    },
    end: {
      de: 'Beenden',
      en: 'Sign out',
      es: 'Cerrar sesión',
      fr: 'Fermer la session',
      it: 'Chiudi la sessione',
      'pt-br': 'Encerrar',
    },
    endDescription: {
      de: 'Dieses Gerät muss sich erneut anmelden, um Ihr Konto zu nutzen.',
      en: 'That device has to sign in again to use your account.',
      es: 'Ese dispositivo tendrá que volver a iniciar sesión para usar tu cuenta.',
      fr: 'Cet appareil devra se reconnecter pour utiliser votre compte.',
      it: 'Quel dispositivo dovrà accedere di nuovo per usare il tuo account.',
      'pt-br': 'Esse dispositivo terá de entrar de novo para usar sua conta.',
    },
    ended: {
      de: 'Die Sitzung wurde beendet',
      en: 'The session was signed out',
      es: 'La sesión se cerró',
      fr: 'La session a été fermée',
      it: 'La sessione è stata chiusa',
      'pt-br': 'A sessão foi encerrada',
    },
    endReached: {
      de: 'Das sind alle Sitzungen.',
      en: 'That is every session.',
      es: 'Esas son todas las sesiones.',
      fr: 'Ce sont toutes les sessions.',
      it: 'Queste sono tutte le sessioni.',
      'pt-br': 'Essas são todas as sessões.',
    },
    endTitle: {
      de: 'Sitzung auf {device} beenden?',
      en: 'Sign out of {device}?',
      es: '¿Cerrar la sesión de {device}?',
      fr: 'Fermer la session de {device} ?',
      it: 'Chiudere la sessione di {device}?',
      'pt-br': 'Encerrar a sessão de {device}?',
    },
    lastActive: {
      de: 'Zuletzt aktiv',
      en: 'Last active',
      es: 'Última actividad',
      fr: 'Dernière activité',
      it: 'Ultima attività',
      'pt-br': 'Última atividade',
    },
    list: {
      de: 'Aktive Sitzungen',
      en: 'Signed-in sessions',
      es: 'Sesiones iniciadas',
      fr: 'Sessions actives',
      it: 'Sessioni attive',
      'pt-br': 'Sessões ativas',
    },
    loadingMore: {
      de: 'Weitere Sitzungen werden geladen…',
      en: 'Loading more sessions…',
      es: 'Cargando más sesiones…',
      fr: 'Chargement d’autres sessions…',
      it: 'Caricamento di altre sessioni…',
      'pt-br': 'Carregando mais sessões…',
    },
    loadMore: {
      de: 'Weitere Sitzungen laden',
      en: 'Load more sessions',
      es: 'Cargar más sesiones',
      fr: 'Charger plus de sessions',
      it: 'Carica altre sessioni',
      'pt-br': 'Carregar mais sessões',
    },
    moreFailed: {
      de: 'Weitere Sitzungen konnten nicht geladen werden.',
      en: 'More sessions could not be loaded.',
      es: 'No se pudieron cargar más sesiones.',
      fr: 'Impossible de charger plus de sessions.',
      it: 'Non è stato possibile caricare altre sessioni.',
      'pt-br': 'Não foi possível carregar mais sessões.',
    },
    others: {
      de: 'Andere Sitzungen beenden',
      en: 'Sign out of other sessions',
      es: 'Cerrar las demás sesiones',
      fr: 'Fermer les autres sessions',
      it: 'Chiudi le altre sessioni',
      'pt-br': 'Encerrar as outras sessões',
    },
    othersDescription: {
      de: 'Alle anderen Geräte müssen sich erneut anmelden. Dieses bleibt angemeldet.',
      en: 'Every other device has to sign in again. This one stays signed in.',
      es: 'Todos los demás dispositivos tendrán que volver a iniciar sesión. Este sigue conectado.',
      fr: 'Tous les autres appareils devront se reconnecter. Celui-ci reste connecté.',
      it: 'Tutti gli altri dispositivi dovranno accedere di nuovo. Questo resta connesso.',
      'pt-br':
        'Todos os outros dispositivos terão de entrar de novo. Este continua conectado.',
    },
    othersEnded: {
      de: '{count, plural, =0 {Keine andere Sitzung war aktiv} one {# Sitzung wurde beendet} other {# Sitzungen wurden beendet}}',
      en: '{count, plural, =0 {No other session was signed in} one {# session was signed out} other {# sessions were signed out}}',
      es: '{count, plural, =0 {No había otra sesión iniciada} one {Se cerró # sesión} other {Se cerraron # sesiones}}',
      fr: '{count, plural, =0 {Aucune autre session n’était active} one {# session a été fermée} other {# sessions ont été fermées}}',
      it: '{count, plural, =0 {Nessun’altra sessione era attiva} one {# sessione è stata chiusa} other {# sessioni sono state chiuse}}',
      'pt-br':
        '{count, plural, =0 {Nenhuma outra sessão estava ativa} one {# sessão foi encerrada} other {# sessões foram encerradas}}',
    },
    othersTitle: {
      de: 'Alle anderen Sitzungen beenden?',
      en: 'Sign out of every other session?',
      es: '¿Cerrar todas las demás sesiones?',
      fr: 'Fermer toutes les autres sessions ?',
      it: 'Chiudere tutte le altre sessioni?',
      'pt-br': 'Encerrar todas as outras sessões?',
    },
    thisDevice: {
      de: 'Dieses Gerät',
      en: 'This device',
      es: 'Este dispositivo',
      fr: 'Cet appareil',
      it: 'Questo dispositivo',
      'pt-br': 'Este dispositivo',
    },
    unknownDevice: {
      de: 'Unbekanntes Gerät',
      en: 'Unknown device',
      es: 'Dispositivo desconocido',
      fr: 'Appareil inconnu',
      it: 'Dispositivo sconosciuto',
      'pt-br': 'Dispositivo desconhecido',
    },
  },
}

/**
 * The settings the account menu opens over the page: the person's own
 * sections, grouped in its rail, each with the line its header says.
 */
export function accountCopy(secured: boolean): CopyTree {
  return {
    group: {
      de: 'Ihr Konto',
      en: 'Your account',
      es: 'Tu cuenta',
      fr: 'Votre compte',
      it: 'Il tuo account',
      'pt-br': 'Sua conta',
    },
    notifications: wordsWith('notice_preference', {
      description: {
        de: 'Auf welchen Wegen Sie Benachrichtigungen erhalten. Codes und Änderungen an Ihrem Konto kommen immer an.',
        en: 'Where your notices reach you. Codes and changes to your account always arrive.',
        es: 'Por dónde te llegan los avisos. Los códigos y los cambios de tu cuenta llegan siempre.',
        fr: 'Par où vos notifications arrivent. Les codes et les changements de votre compte arrivent toujours.',
        it: 'Dove ti arrivano gli avvisi. I codici e le modifiche del tuo account arrivano sempre.',
        'pt-br':
          'Por onde os avisos chegam até você. Códigos e mudanças na sua conta chegam sempre.',
      },
      label: {
        de: 'Benachrichtigungen',
        en: 'Notifications',
        es: 'Avisos',
        fr: 'Notifications',
        it: 'Avvisi',
        'pt-br': 'Avisos',
      },
    }),
    preferences: {
      description: {
        de: 'Ihre Sprache und die Zeitzone, in der Ihre Daten angezeigt werden.',
        en: 'Your language and the time zone your dates are shown in.',
        es: 'Tu idioma y la zona horaria en que se muestran tus fechas.',
        fr: 'Votre langue et le fuseau dans lequel vos dates sont affichées.',
        it: 'La tua lingua e il fuso orario in cui vengono mostrate le tue date.',
        'pt-br': 'Seu idioma e o fuso em que suas datas são mostradas.',
      },
      label: {
        de: 'Präferenzen',
        en: 'Preferences',
        es: 'Preferencias',
        fr: 'Préférences',
        it: 'Preferenze',
        'pt-br': 'Preferências',
      },
    },
    profile: {
      description: wordsWith(
        'company',
        {
          de: 'Wie Sie für die Menschen erscheinen, mit denen Sie arbeiten.',
          en: 'How you appear to the people you work with.',
          es: 'Cómo te ven las personas con las que trabajas.',
          fr: 'Comment vous apparaissez aux personnes avec qui vous travaillez.',
          it: 'Come appari alle persone con cui lavori.',
          'pt-br': 'Como as pessoas com quem você trabalha veem você.',
        },
        {
          de: 'Wie andere Sie sehen.',
          en: 'How other people see you.',
          es: 'Cómo te ven los demás.',
          fr: 'Comment les autres vous voient.',
          it: 'Come ti vedono gli altri.',
          'pt-br': 'Como as outras pessoas veem você.',
        },
      ),
      label: {
        de: 'Mein Profil',
        en: 'My profile',
        es: 'Mi perfil',
        fr: 'Mon profil',
        it: 'Il mio profilo',
        'pt-br': 'Meu perfil',
      },
    },
    ...(secured
      ? {
          security: wordsWith('sign_in_password', {
            description: wordsWith(
              'email_verification',
              {
                de: 'Das Passwort, mit dem Sie sich anmelden, und die E-Mail-Adresse, mit der Sie Ihr Konto wiederherstellen.',
                en: 'The password you sign in with, and the email that recovers your account.',
                es: 'La contraseña con la que entras y el correo que recupera tu cuenta.',
                fr: 'Le mot de passe de connexion et l’adresse e-mail qui récupère votre compte.',
                it: 'La password con cui accedi e l’email con cui recuperi il tuo account.',
                'pt-br':
                  'A senha com que você entra e o e-mail que recupera sua conta.',
              },
              {
                de: 'Das Passwort, mit dem Sie sich anmelden.',
                en: 'The password you sign in with.',
                es: 'La contraseña con la que entras.',
                fr: 'Le mot de passe avec lequel vous vous connectez.',
                it: 'La password con cui accedi.',
                'pt-br': 'A senha com que você entra.',
              },
            ),
            label: {
              de: 'Sicherheit',
              en: 'Security',
              es: 'Seguridad',
              fr: 'Sécurité',
              it: 'Sicurezza',
              'pt-br': 'Segurança',
            },
          }),
          sessions: {
            description: {
              de: 'Wo Sie gerade angemeldet sind.',
              en: 'Where you are signed in right now.',
              es: 'Dónde tienes la sesión iniciada ahora.',
              fr: 'Où votre compte est ouvert en ce moment.',
              it: 'Dove hai effettuato l’accesso in questo momento.',
              'pt-br': 'Onde você está conectado agora.',
            },
            label: {
              de: 'Sitzungen',
              en: 'Sessions',
              es: 'Sesiones',
              fr: 'Sessions',
              it: 'Sessioni',
              'pt-br': 'Sessões',
            },
          },
        }
      : {}),
    title: {
      de: 'Einstellungen',
      en: 'Settings',
      es: 'Configuración',
      fr: 'Paramètres',
      it: 'Impostazioni',
      'pt-br': 'Configurações',
    },
  }
}

/** The home of a product app: who is welcomed, and the page it grows into. */
export const HOME_COPY: CopyTree = {
  description: {
    de: 'Alles, was Sie als Nächstes erstellen, beginnt hier.',
    en: 'Everything you build next starts here.',
    es: 'Todo lo que construyas a continuación empieza aquí.',
    fr: 'Tout ce que vous construirez ensuite commence ici.',
    it: 'Tutto ciò che costruirai comincia qui.',
    'pt-br': 'Tudo o que você construir a seguir começa aqui.',
  },
  empty: {
    description: {
      de: 'Diese Seite füllt sich, während das Produkt wächst.',
      en: 'This page fills in as the product grows.',
      es: 'Esta página se llena a medida que el producto crece.',
      fr: 'Cette page se remplit à mesure que le produit grandit.',
      it: 'Questa pagina si riempie man mano che il prodotto cresce.',
      'pt-br': 'Esta página ganha conteúdo conforme o produto cresce.',
    },
    title: {
      de: 'Noch nichts hier',
      en: 'Nothing here yet',
      es: 'Todavía no hay nada aquí',
      fr: 'Rien pour le moment',
      it: 'Ancora niente qui',
      'pt-br': 'Nada aqui ainda',
    },
  },
  welcome: {
    de: 'Willkommen, {name}',
    en: 'Welcome, {name}',
    es: 'Te damos la bienvenida, {name}',
    fr: 'Bienvenue, {name}',
    it: 'Ti diamo il benvenuto, {name}',
    'pt-br': 'Boas-vindas, {name}',
  },
}

/**
 * The words of the management screens one app holds, merged into its `iam`
 * namespace: the auth app's flows, and each product audience's own areas.
 */
export function iamScreensCopy(
  kind: 'audience' | 'auth',
  audience: string,
  features?: Features,
): CopyTree {
  if (kind === 'auth') {
    return AUTH_SCREENS_COPY
  }

  const hasSecurity = isSecuredAudience(audience)
  const backofficeCopy = hasCompany(features)
    ? {
        ...BACKOFFICE_COPY,
        invitations: teamWords(INVITATIONS_COPY, features),
        members: teamWords(MEMBERS_LIST_COPY, features),
      }
    : PEOPLE_BACKOFFICE_COPY

  return {
    account: accountCopy(hasSecurity),
    home: HOME_COPY,
    ...(hasSecurity
      ? {
          security: SECURITY_COPY,
        }
      : {}),
    ...(audience === 'console' ? CONSOLE_COPY : {}),
    ...(audience === 'backoffice' ? backofficeCopy : {}),
  }
}

const OTHER_KIND: Copy = {
  de: '{count, plural, one {Eintrag} other {Einträge}}',
  en: '{count, plural, one {record} other {records}}',
  es: '{count, plural, one {registro} other {registros}}',
  fr: '{count, plural, one {enregistrement} other {enregistrements}}',
  it: '{count, plural, one {elemento} other {elementi}}',
  'pt-br': '{count, plural, one {registro} other {registros}}',
}

const WHOLE_ORGANIZATION: Copy = wordsWith('workspaces', {
  de: 'Gesamte Organisation',
  en: 'Whole organization',
  es: 'Toda la organización',
  fr: 'Toute l’organisation',
  it: 'Intera organizzazione',
  'pt-br': 'Organização inteira',
})

const SETTINGS: Copy = {
  de: 'Einstellungen',
  en: 'Settings',
  es: 'Configuración',
  fr: 'Paramètres',
  it: 'Impostazioni',
  'pt-br': 'Configurações',
}

const ROLE: Copy = {
  de: 'Rolle',
  en: 'Role',
  es: 'Rol',
  fr: 'Rôle',
  it: 'Ruolo',
  'pt-br': 'Papel',
}

const SCOPE: Copy = wordsWith('workspaces', {
  de: 'Zugriff auf',
  en: 'Access to',
  es: 'Acceso a',
  fr: 'Accès à',
  it: 'Accesso a',
  'pt-br': 'Acesso a',
})

/** What a role is, said where a person picks one. */
const ROLE_TOOLTIP: Copy = wordsWith(
  'company',
  {
    de: 'Eine Rolle ist eine Gruppe von Berechtigungen: Jedes Mitglied hat eine Rolle und darf genau das, was sie erlaubt. Rollen werden unter Einstellungen › Rollen verwaltet.',
    en: 'A role is a set of permissions: each member holds one, and may do exactly what it grants. Roles are managed under Settings › Roles.',
    es: 'Un rol es un conjunto de permisos: cada miembro tiene uno y puede hacer exactamente lo que concede. Los roles se gestionan en Configuración › Roles.',
    fr: 'Un rôle est un ensemble d’autorisations : chaque membre en a un et peut faire exactement ce qu’il permet. Les rôles se gèrent dans Paramètres › Rôles.',
    it: 'Un ruolo è un insieme di permessi: ogni membro ne ha uno e può fare esattamente ciò che consente. I ruoli si gestiscono in Impostazioni › Ruoli.',
    'pt-br':
      'Um papel é um conjunto de permissões: cada membro tem um e pode fazer exatamente o que ele concede. Os papéis ficam em Configurações › Papéis.',
  },
  {
    de: 'Eine Rolle ist eine Gruppe von Berechtigungen: Jedes Mitglied hat eine Rolle und darf genau das, was sie erlaubt. Rollen werden unter Verwaltung › Rollen verwaltet.',
    en: 'A role is a set of permissions: each member holds one, and may do exactly what it grants. Roles are managed under Management › Roles.',
    es: 'Un rol es un conjunto de permisos: cada miembro tiene uno y puede hacer exactamente lo que concede. Los roles se gestionan en Gestión › Roles.',
    fr: 'Un rôle est un ensemble d’autorisations : chaque membre en a un et peut faire exactement ce qu’il permet. Les rôles se gèrent dans Gestion › Rôles.',
    it: 'Un ruolo è un insieme di permessi: ogni membro ne ha uno e può fare esattamente ciò che consente. I ruoli si gestiscono in Gestione › Ruoli.',
    'pt-br':
      'Um papel é um conjunto de permissões: cada membro tem um e pode fazer exatamente o que ele concede. Os papéis ficam em Gestão › Papéis.',
  },
)

const WORKSPACE_TOOLTIP: Copy = wordsWith('workspaces', {
  de: 'Ein Arbeitsbereich ist ein Teil der Organisation. Der Zugriff auf einen Arbeitsbereich zeigt nur, was zu ihm gehört. Der Zugriff auf die gesamte Organisation zeigt alles.',
  en: 'A workspace is a part of the organization. Access to one workspace shows only what belongs to it; access to the whole organization shows everything.',
  es: 'Un espacio de trabajo es una parte de la organización. El acceso a un espacio muestra solo lo que le pertenece; el acceso a toda la organización lo muestra todo.',
  fr: 'Un espace de travail est une partie de l’organisation. L’accès à un espace de travail montre seulement ce qui lui appartient. L’accès à toute l’organisation montre tout.',
  it: 'Uno spazio di lavoro è una parte dell’organizzazione. L’accesso a uno spazio di lavoro mostra solo ciò che gli appartiene. L’accesso all’intera organizzazione mostra tutto.',
  'pt-br':
    'Um espaço de trabalho é uma parte da organização. O acesso a um espaço mostra só o que pertence a ele; o acesso à organização inteira mostra tudo.',
})

/** The people of the organization: the list, one member, their role and removal. */
const MEMBERS_COPY: CopyTree = {
  added: {
    de: 'Hinzugefügt',
    en: 'Added',
    es: 'Agregado',
    fr: 'Ajout',
    it: 'Aggiunta',
    'pt-br': 'Adicionado',
  },
  changeRole: {
    de: 'Rolle ändern',
    en: 'Change role',
    es: 'Cambiar rol',
    fr: 'Changer le rôle',
    it: 'Cambia ruolo',
    'pt-br': 'Alterar papel',
  },
  changeRoleDescription: {
    de: 'Was die Person hier tun darf, ändert sich mit ihrer nächsten Anfrage.',
    en: 'What they may do here changes on their next request.',
    es: 'Lo que puede hacer aquí cambia en su próxima solicitud.',
    fr: 'Ce que la personne peut faire ici change dès sa prochaine requête.',
    it: 'Ciò che la persona può fare qui cambia alla prossima richiesta.',
    'pt-br': 'O que a pessoa pode fazer aqui muda na próxima requisição.',
  },
  changeRoleHint: wordsWith(
    'company',
    {
      de: 'Geben Sie der Person eine andere Rolle der Organisation.',
      en: 'Give them another role of the organization.',
      es: 'Dale otro rol de la organización.',
      fr: 'Donnez à cette personne un autre rôle de l’organisation.',
      it: 'Assegna a questa persona un altro ruolo dell’organizzazione.',
      'pt-br': 'Dê a essa pessoa outro papel da organização.',
    },
    {
      de: 'Geben Sie der Person eine andere Rolle des Teams.',
      en: 'Give them another role of the team.',
      es: 'Dale otro rol del equipo.',
      fr: 'Donnez à cette personne un autre rôle de l’équipe.',
      it: 'Assegna a questa persona un altro ruolo del team.',
      'pt-br': 'Dê a essa pessoa outro papel da equipe.',
    },
  ),
  changeRoleTitle: {
    de: 'Rolle von {name} ändern',
    en: 'Change the role of {name}',
    es: 'Cambiar el rol de {name}',
    fr: 'Changer le rôle de {name}',
    it: 'Cambia il ruolo di {name}',
    'pt-br': 'Alterar o papel de {name}',
  },
  description: wordsWith(
    'company',
    {
      de: 'Wer Zugriff auf die Organisation hat und welche Rolle jede Person hat.',
      en: 'Who has access to the organization, and the role each one holds.',
      es: 'Quién tiene acceso a la organización y el rol de cada uno.',
      fr: 'Qui a accès à l’organisation et le rôle de chaque personne.',
      it: 'Chi ha accesso all’organizzazione e il ruolo di ogni persona.',
      'pt-br': 'Quem tem acesso à organização e o papel de cada um.',
    },
    {
      de: 'Wer die Plattform betreibt und welche Rolle jede Person hat.',
      en: 'Who operates the platform, and the role each one holds.',
      es: 'Quién opera la plataforma y el rol de cada uno.',
      fr: 'Qui gère la plateforme et le rôle de chaque personne.',
      it: 'Chi gestisce la piattaforma e il ruolo di ogni persona.',
      'pt-br': 'Quem opera a plataforma e o papel de cada um.',
    },
  ),
  kinds: {
    other: OTHER_KIND,
    session: {
      de: '{count, plural, one {aktive Sitzung} other {aktive Sitzungen}}',
      en: '{count, plural, one {signed-in session} other {signed-in sessions}}',
      es: '{count, plural, one {sesión iniciada} other {sesiones iniciadas}}',
      fr: '{count, plural, one {session active} other {sessions actives}}',
      it: '{count, plural, one {sessione attiva} other {sessioni attive}}',
      'pt-br': '{count, plural, one {sessão ativa} other {sessões ativas}}',
    },
  },
  member: {
    de: 'Mitglied',
    en: 'Member',
    es: 'Miembro',
    fr: 'Membre',
    it: 'Membro',
    'pt-br': 'Membro',
  },
  memberDescription: wordsWith(
    'company',
    {
      de: 'Der Zugriff dieser Person auf diese Organisation.',
      en: 'Their access to this organization.',
      es: 'Su acceso a esta organización.',
      fr: 'L’accès de cette personne à cette organisation.',
      it: 'L’accesso di questa persona a questa organizzazione.',
      'pt-br': 'O acesso dessa pessoa a esta organização.',
    },
    {
      de: 'Der Zugriff dieser Person auf die Plattform.',
      en: 'Their access to the platform.',
      es: 'Su acceso a la plataforma.',
      fr: 'L’accès de cette personne à la plateforme.',
      it: 'L’accesso di questa persona alla piattaforma.',
      'pt-br': 'O acesso dessa pessoa à plataforma.',
    },
  ),
  members: wordsWithout('company', {
    de: 'Mitglieder',
    en: 'Members',
    es: 'Miembros',
    fr: 'Membres',
    it: 'Membri',
    'pt-br': 'Membros',
  }),
  pending: {
    de: 'Offen',
    en: 'Pending',
    es: 'Pendientes',
    fr: 'En attente',
    it: 'In sospeso',
    'pt-br': 'Pendentes',
  },
  person: {
    de: 'Person',
    en: 'Person',
    es: 'Persona',
    fr: 'Personne',
    it: 'Persona',
    'pt-br': 'Pessoa',
  },
  pickAnotherRole: {
    de: 'Wählen Sie zuerst eine andere Rolle.',
    en: 'Pick another role first.',
    es: 'Primero elige otro rol.',
    fr: 'Choisissez d’abord un autre rôle.',
    it: 'Scegli prima un altro ruolo.',
    'pt-br': 'Escolha outro papel primeiro.',
  },
  remove: wordsWith(
    'company',
    {
      de: 'Aus der Organisation entfernen',
      en: 'Remove from the organization',
      es: 'Quitar de la organización',
      fr: 'Retirer de l’organisation',
      it: 'Rimuovi dall’organizzazione',
      'pt-br': 'Remover da organização',
    },
    {
      de: 'Aus dem Team entfernen',
      en: 'Remove from the team',
      es: 'Quitar del equipo',
      fr: 'Retirer de l’équipe',
      it: 'Rimuovi dal team',
      'pt-br': 'Remover da equipe',
    },
  ),
  removeDescription: {
    de: 'Der Zugriff dieser Person endet hier sofort. Sie können sie später erneut einladen.',
    en: 'Their access here ends at once. You can invite them again later.',
    es: 'Su acceso termina de inmediato. Puedes volver a invitarle más tarde.',
    fr: 'L’accès de cette personne prend fin immédiatement. Vous pourrez l’inviter à nouveau plus tard.',
    it: 'L’accesso di questa persona termina subito. Potrai invitarla di nuovo in seguito.',
    'pt-br':
      'O acesso dessa pessoa termina na hora. Você pode convidá-la de novo depois.',
  },
  removed: {
    de: '{name} hat keinen Zugriff mehr',
    en: '{name} no longer has access',
    es: '{name} ya no tiene acceso',
    fr: '{name} n’a plus accès',
    it: '{name} non ha più accesso',
    'pt-br': '{name} não tem mais acesso',
  },
  removeHint: {
    de: 'Das Konto bleibt bestehen. Nur der Zugriff hier endet.',
    en: 'Their account stays; only their access here ends.',
    es: 'Su cuenta sigue existiendo; solo termina su acceso aquí.',
    fr: 'Le compte est conservé. Seul l’accès ici prend fin.',
    it: 'L’account resta. Termina solo l’accesso qui.',
    'pt-br': 'A conta continua existindo; só o acesso aqui termina.',
  },
  removeLabel: {
    de: 'Zugriff entfernen',
    en: 'Remove access',
    es: 'Quitar acceso',
    fr: 'Retirer l’accès',
    it: 'Rimuovi accesso',
    'pt-br': 'Remover acesso',
  },
  removeTitle: {
    de: '{name} entfernen?',
    en: 'Remove {name}?',
    es: '¿Quitar a {name}?',
    fr: 'Retirer {name} ?',
    it: 'Rimuovere {name}?',
    'pt-br': 'Remover {name}?',
  },
  role: ROLE,
  roleChanged: {
    de: 'Die Rolle wurde geändert',
    en: 'The role was changed',
    es: 'El rol se cambió',
    fr: 'Le rôle a été changé',
    it: 'Il ruolo è stato cambiato',
    'pt-br': 'O papel foi alterado',
  },
  rolePlaceholder: {
    de: 'Rolle auswählen',
    en: 'Choose a role',
    es: 'Elige un rol',
    fr: 'Choisissez un rôle',
    it: 'Scegli un ruolo',
    'pt-br': 'Escolha um papel',
  },
  roleTooltip: ROLE_TOOLTIP,
  scope: SCOPE,
  search: {
    de: 'Mitglieder suchen',
    en: 'Search members',
    es: 'Buscar miembros',
    fr: 'Rechercher des membres',
    it: 'Cerca membri',
    'pt-br': 'Pesquisar membros',
  },
  searchPlaceholder: PEOPLE_SEARCH_PLACEHOLDER,
  status: wordsWith('company', {
    active: {
      de: 'Aktiv',
      en: 'Active',
      es: 'Activo',
      fr: 'Actif',
      it: 'Attivo',
      'pt-br': 'Ativo',
    },
    suspended: {
      de: 'Gesperrt',
      en: 'Suspended',
      es: 'Suspendido',
      fr: 'Suspendu',
      it: 'Sospeso',
      'pt-br': 'Suspenso',
    },
  }),
  statusLabel: wordsWith('company', {
    de: 'Status',
    en: 'Status',
    es: 'Estado',
    fr: 'Statut',
    it: 'Stato',
    'pt-br': 'Situação',
  }),
  tabs: {
    de: 'Mitglieder und Einladungen',
    en: 'Members and invitations',
    es: 'Miembros e invitaciones',
    fr: 'Membres et invitations',
    it: 'Membri e inviti',
    'pt-br': 'Membros e convites',
  },
  title: wordsWith(
    'company',
    {
      de: 'Mitglieder',
      en: 'Members',
      es: 'Miembros',
      fr: 'Membres',
      it: 'Membri',
      'pt-br': 'Membros',
    },
    {
      de: 'Team',
      en: 'Team',
      es: 'Equipo',
      fr: 'Équipe',
      it: 'Team',
      'pt-br': 'Equipe',
    },
  ),
  wholeOrganization: WHOLE_ORGANIZATION,
  you: {
    de: 'Sie',
    en: 'You',
    es: 'Tú',
    fr: 'Vous',
    it: 'Tu',
    'pt-br': 'Você',
  },
}

const NAME: Copy = {
  de: 'Name',
  en: 'Name',
  es: 'Nombre',
  fr: 'Nom',
  it: 'Nome',
  'pt-br': 'Nome',
}

const NAME_REQUIRED: Copy = {
  de: 'Geben Sie einen Namen ein.',
  en: 'Enter a name.',
  es: 'Escribe un nombre.',
  fr: 'Saisissez un nom.',
  it: 'Inserisci un nome.',
  'pt-br': 'Informe um nome.',
}

const DELETE: Copy = {
  de: 'Löschen',
  en: 'Delete',
  es: 'Eliminar',
  fr: 'Supprimer',
  it: 'Elimina',
  'pt-br': 'Excluir',
}

const SAVE: Copy = {
  de: 'Speichern',
  en: 'Save',
  es: 'Guardar',
  fr: 'Enregistrer',
  it: 'Salva',
  'pt-br': 'Salvar',
}

/** A project whose only channel is the link copies it by hand: nothing goes out. */
function sendsInvitations(features: Features): boolean {
  return features.has('invite_email') || features.has('invite_whatsapp')
}

/** The organization's invitations: the list, inviting, resending, revoking. */
const INVITATIONS_COPY: CopyTree = {
  byEmail: wordsWith('invite_send_choice', {
    de: 'E-Mail',
    en: 'Email',
    es: 'Correo',
    fr: 'E-mail',
    it: 'Email',
    'pt-br': 'E-mail',
  }),
  byWhatsApp: wordsWith('invite_send_choice', {
    de: 'WhatsApp',
    en: 'WhatsApp',
    es: 'WhatsApp',
    fr: 'WhatsApp',
    it: 'WhatsApp',
    'pt-br': 'WhatsApp',
  }),
  cancel: CANCEL,
  channel: wordsWith('invite_send_choice', {
    de: 'Einladen per',
    en: 'Invite by',
    es: 'Invitar por',
    fr: 'Inviter par',
    it: 'Invita tramite',
    'pt-br': 'Convidar por',
  }),
  contact: wordsWhen(
    (features) =>
      features.has('invite_to_email') && features.has('invite_to_phone'),
    {
      de: 'Kontakt',
      en: 'Contact',
      es: 'Contacto',
      fr: 'Contact',
      it: 'Contatto',
      'pt-br': 'Contato',
    },
  ),
  contactHint: wordsWhen(
    sendsInvitations,
    {
      de: 'Der Link, den wir senden, gilt einige Tage. Danach senden Sie ihn über die Liste erneut.',
      en: 'The link we send lasts a few days; after that, send it again from the list.',
      es: 'El enlace que enviamos dura unos días; después, reenvíalo desde la lista.',
      fr: 'Le lien envoyé est valable quelques jours. Ensuite, renvoyez-le depuis la liste.',
      it: 'Il link che inviamo vale alcuni giorni. Dopo, invialo di nuovo dall’elenco.',
      'pt-br':
        'O link que enviamos vale por alguns dias; depois disso, reenvie pela lista.',
    },
    {
      de: 'Der Link gilt einige Tage; danach erstellen Sie in der Liste einen neuen.',
      en: 'The link lasts a few days; after that, create a new one from the list.',
      es: 'El enlace dura unos días; después, crea uno nuevo desde la lista.',
      fr: 'Le lien est valable quelques jours ; ensuite, créez-en un nouveau depuis la liste.',
      it: 'Il link dura alcuni giorni; poi creane uno nuovo dall’elenco.',
      'pt-br':
        'O link vale por alguns dias; depois disso, crie outro pela lista.',
    },
  ),
  contactRequired: wordsWhen(
    (features) =>
      features.has('invite_to_email') && features.has('invite_to_phone'),
    {
      de: 'Geben Sie eine E-Mail-Adresse oder eine Telefonnummer ein.',
      en: 'Enter an email or a phone number.',
      es: 'Introduce un correo o un teléfono.',
      fr: 'Saisissez une adresse e-mail ou un numéro de téléphone.',
      it: 'Inserisci un’email o un numero di telefono.',
      'pt-br': 'Informe um e-mail ou um telefone.',
    },
  ),
  contactTooltip: wordsWhen(
    (features) =>
      !features.has('invite_to_phone') || !sendsInvitations(features),
    wordsWhen(
      sendsInvitations,
      wordsWith(
        'company',
        {
          de: 'Die Person erhält eine E-Mail mit einem Link zum Beitreten. Beim Beitritt wird ihr Konto erstellt, oder sie meldet sich bei dem Konto an, das zu dieser Adresse bereits gehört.',
          en: 'The person receives an email with a link to join. Joining creates their account, or signs in to the one this address already has.',
          es: 'La persona recibe un correo con un enlace para unirse. Al unirse se crea su cuenta, o entra con la que esta dirección ya tiene.',
          fr: 'La personne reçoit un e-mail avec un lien pour rejoindre l’organisation. Son compte est alors créé, ou elle se connecte à celui que cette adresse a déjà.',
          it: 'La persona riceve un’email con un link per entrare. Entrando viene creato il suo account, oppure accede a quello che questo indirizzo ha già.',
          'pt-br':
            'A pessoa recebe um e-mail com um link para entrar. Ao entrar, a conta dela é criada — ou ela entra na conta que este endereço já tem.',
        },
        {
          de: 'Die Person erhält eine E-Mail mit einem Link zum Beitreten. Beim Beitritt wird ihr Konto erstellt, oder sie meldet sich bei dem Konto an, das zu dieser Adresse bereits gehört.',
          en: 'The person receives an email with a link to join. Joining creates their account, or signs in to the one this address already has.',
          es: 'La persona recibe un correo con un enlace para unirse. Al unirse se crea su cuenta, o entra con la que esta dirección ya tiene.',
          fr: 'La personne reçoit un e-mail avec un lien pour rejoindre l’équipe. Son compte est alors créé, ou elle se connecte à celui que cette adresse a déjà.',
          it: 'La persona riceve un’email con un link per entrare. Entrando viene creato il suo account, oppure accede a quello che questo indirizzo ha già.',
          'pt-br':
            'A pessoa recebe um e-mail com um link para entrar. Ao entrar, a conta dela é criada — ou ela entra na conta que este endereço já tem.',
        },
      ),
      {
        de: 'Wer den Link öffnet, bestätigt diesen Kontakt mit einem Code. Beim Beitritt wird das Konto erstellt, oder die Person meldet sich bei dem Konto an, das zu diesem Kontakt bereits gehört.',
        en: 'Whoever opens the link confirms this contact with a code. Joining creates their account, or signs in to the one this contact already has.',
        es: 'Quien abre el enlace confirma este contacto con un código. Al unirse se crea su cuenta, o entra con la que este contacto ya tiene.',
        fr: 'La personne qui ouvre le lien confirme ce contact avec un code. Son compte est alors créé, ou elle se connecte à celui que ce contact a déjà.',
        it: 'Chi apre il link conferma questo contatto con un codice. Entrando viene creato il suo account, oppure accede a quello che questo contatto ha già.',
        'pt-br':
          'Quem abre o link confirma este contato com um código. Ao entrar, a conta é criada — ou a pessoa entra na conta que este contato já tem.',
      },
    ),
    contactWords(
      {
        both: {
          de: 'Die Person erhält dort einen Link zum Beitreten. Beim Beitritt wird ihr Konto erstellt, oder sie meldet sich bei dem Konto an, das zu diesem Kontakt bereits gehört.',
          en: 'The person receives a link to join there. Joining creates their account, or signs in to the one this contact already has.',
          es: 'La persona recibe ahí un enlace para unirse. Al unirse se crea su cuenta, o entra con la que este contacto ya tiene.',
          fr: 'La personne y reçoit un lien pour accepter l’invitation. Son compte est alors créé, ou elle se connecte à celui que ce contact a déjà.',
          it: 'La persona riceve lì un link per entrare. Entrando viene creato il suo account, oppure accede a quello che questo contatto ha già.',
          'pt-br':
            'A pessoa recebe ali um link para entrar. Ao entrar, a conta dela é criada — ou ela entra na conta que este contato já tem.',
        },
        email: {
          de: 'Die Person erhält dort einen Link zum Beitreten. Beim Beitritt wird ihr Konto erstellt, oder sie meldet sich bei dem Konto an, das zu diesem Kontakt bereits gehört.',
          en: 'The person receives a link to join there. Joining creates their account, or signs in to the one this contact already has.',
          es: 'La persona recibe ahí un enlace para unirse. Al unirse se crea su cuenta, o entra con la que este contacto ya tiene.',
          fr: 'La personne y reçoit un lien pour accepter l’invitation. Son compte est alors créé, ou elle se connecte à celui que ce contact a déjà.',
          it: 'La persona riceve lì un link per entrare. Entrando viene creato il suo account, oppure accede a quello che questo contatto ha già.',
          'pt-br':
            'A pessoa recebe ali um link para entrar. Ao entrar, a conta dela é criada — ou ela entra na conta que este contato já tem.',
        },
        phone: {
          de: 'Die Person erhält eine WhatsApp-Nachricht mit einem Link zum Beitreten. Beim Beitritt wird ihr Konto erstellt, oder sie meldet sich bei dem Konto an, das zu dieser Nummer bereits gehört.',
          en: 'The person receives a WhatsApp message with a link to join. Joining creates their account, or signs in to the one this number already has.',
          es: 'La persona recibe un mensaje de WhatsApp con un enlace para unirse. Al unirse se crea su cuenta, o entra con la que este número ya tiene.',
          fr: 'La personne reçoit un message WhatsApp avec un lien pour accepter l’invitation. Son compte est alors créé, ou elle se connecte à celui que ce numéro a déjà.',
          it: 'La persona riceve un messaggio WhatsApp con un link per entrare. Entrando viene creato il suo account, oppure accede a quello che questo numero ha già.',
          'pt-br':
            'A pessoa recebe uma mensagem no WhatsApp com um link para entrar. Ao entrar, a conta dela é criada — ou ela entra na conta que este número já tem.',
        },
      },
      INVITED_CONTACTS,
    ),
  ),
  copyLink: wordsWith('invite_link', {
    de: 'Link kopieren',
    en: 'Copy link',
    es: 'Copiar enlace',
    fr: 'Copier le lien',
    it: 'Copia link',
    'pt-br': 'Copiar link',
  }),
  description: wordsWith(
    'company',
    {
      de: 'Die Personen, die in die Organisation eingeladen wurden, und was jede erhalten wird.',
      en: 'The people asked to join the organization, and what each will hold.',
      es: 'Las personas invitadas a la organización y lo que tendrá cada una.',
      fr: 'Les personnes invitées à rejoindre l’organisation et ce que chacune aura.',
      it: 'Le persone invitate nell’organizzazione e ciò che ognuna avrà.',
      'pt-br':
        'As pessoas convidadas para a organização e o que cada uma terá.',
    },
    {
      de: 'Die Personen, die ins Team eingeladen wurden, und was jede erhalten wird.',
      en: 'The people asked to join the team, and what each will hold.',
      es: 'Las personas invitadas al equipo y lo que tendrá cada una.',
      fr: 'Les personnes invitées à rejoindre l’équipe et ce que chacune aura.',
      it: 'Le persone invitate nel team e ciò che ognuna avrà.',
      'pt-br': 'As pessoas convidadas para a equipe e o que cada uma terá.',
    },
  ),
  done: wordsWith('invite_link', {
    de: 'Fertig',
    en: 'Done',
    es: 'Listo',
    fr: 'Terminé',
    it: 'Fatto',
    'pt-br': 'Concluir',
  }),
  email: wordsWith('invite_to_email', EMAIL),
  emailInvalid: wordsWith('invite_to_email', {
    de: 'Geben Sie eine gültige E-Mail-Adresse ein.',
    en: 'Enter a valid email address.',
    es: 'Introduce un correo electrónico válido.',
    fr: 'Saisissez une adresse e-mail valide.',
    it: 'Inserisci un indirizzo email valido.',
    'pt-br': 'Informe um e-mail válido.',
  }),
  emailPlaceholder: wordsWith('invite_to_email', {
    de: 'name@firma.de',
    en: 'name@company.com',
    es: 'nombre@empresa.com',
    fr: 'nom@entreprise.fr',
    it: 'nome@azienda.it',
    'pt-br': 'nome@empresa.com',
  }),
  empty: {
    de: 'Keine Einladung wartet auf eine Antwort',
    en: 'No invitation is waiting for an answer',
    es: 'Ninguna invitación espera respuesta',
    fr: 'Aucune invitation n’attend de réponse',
    it: 'Nessun invito in attesa di risposta',
    'pt-br': 'Nenhum convite está esperando resposta',
  },
  emptyDescription: wordsWith(
    'company',
    {
      de: 'Laden Sie jemanden ein, um Zugriff auf die Organisation zu geben.',
      en: 'Invite someone to give them access to the organization.',
      es: 'Invita a alguien para darle acceso a la organización.',
      fr: 'Invitez quelqu’un pour lui donner accès à l’organisation.',
      it: 'Invita qualcuno per dargli accesso all’organizzazione.',
      'pt-br': 'Convide alguém para dar acesso à organização.',
    },
    {
      de: 'Laden Sie jemanden ein, um Zugriff auf die Plattform zu geben.',
      en: 'Invite someone to give them access to the platform.',
      es: 'Invita a alguien para darle acceso a la plataforma.',
      fr: 'Invitez quelqu’un pour lui donner accès à la plateforme.',
      it: 'Invita qualcuno per dargli accesso alla piattaforma.',
      'pt-br': 'Convide alguém para dar acesso à plataforma.',
    },
  ),
  expires: {
    de: 'Läuft ab',
    en: 'Expires',
    es: 'Vence',
    fr: 'Expiration',
    it: 'Scadenza',
    'pt-br': 'Expira',
  },
  invitation: {
    de: 'Einladung',
    en: 'Invitation',
    es: 'Invitación',
    fr: 'Invitation',
    it: 'Invito',
    'pt-br': 'Convite',
  },
  invitationDescription: {
    de: 'Wer eingeladen wurde und was die Person erhalten wird.',
    en: 'Who was asked to join, and what they will hold.',
    es: 'A quién se invitó y lo que tendrá.',
    fr: 'Qui a été invité et ce que la personne aura.',
    it: 'Chi è stato invitato e cosa avrà.',
    'pt-br': 'Quem foi convidado e o que vai ter.',
  },
  invite: {
    de: 'Personen einladen',
    en: 'Invite people',
    es: 'Invitar personas',
    fr: 'Inviter des personnes',
    it: 'Invita persone',
    'pt-br': 'Convidar pessoas',
  },
  inviteDescription: wordsWhen(
    sendsInvitations,
    wordsWith(
      'company',
      {
        de: 'Die Person erhält einen Link zum Beitreten, der einige Tage gilt.',
        en: 'They receive a link to join, valid for a few days.',
        es: 'Reciben un enlace para unirse, válido por unos días.',
        fr: 'La personne reçoit un lien pour rejoindre l’organisation, valable quelques jours.',
        it: 'La persona riceve un link per entrare, valido per alcuni giorni.',
        'pt-br': 'A pessoa recebe um link para entrar, válido por alguns dias.',
      },
      {
        de: 'Die Person erhält einen Link zum Beitreten, der einige Tage gilt.',
        en: 'They receive a link to join, valid for a few days.',
        es: 'Reciben un enlace para unirse, válido por unos días.',
        fr: 'La personne reçoit un lien pour rejoindre l’équipe, valable quelques jours.',
        it: 'La persona riceve un link per entrare, valido per alcuni giorni.',
        'pt-br': 'A pessoa recebe um link para entrar, válido por alguns dias.',
      },
    ),
    {
      de: 'Kopieren Sie den Link zum Beitreten, der einige Tage gilt.',
      en: 'Copy the link to join, valid for a few days.',
      es: 'Copia el enlace para unirse, válido por unos días.',
      fr: 'Copiez le lien pour accepter l’invitation, valable quelques jours.',
      it: 'Copia il link per entrare, valido per alcuni giorni.',
      'pt-br': 'Copie o link para entrar, válido por alguns dias.',
    },
  ),
  invited: wordsWhen(sendsInvitations, {
    de: 'Eine Einladung ist unterwegs an {contact}',
    en: 'An invitation is on its way to {contact}',
    es: 'Una invitación va en camino a {contact}',
    fr: 'Une invitation est en route vers {contact}',
    it: 'Un invito è in arrivo a {contact}',
    'pt-br': 'Um convite está a caminho de {contact}',
  }),
  inviteTitle: {
    de: 'Jemanden einladen',
    en: 'Invite someone',
    es: 'Invitar a alguien',
    fr: 'Inviter quelqu’un',
    it: 'Invita qualcuno',
    'pt-br': 'Convidar alguém',
  },
  linkCopied: wordsWith('invite_link', {
    de: 'Link kopiert',
    en: 'Link copied',
    es: 'Enlace copiado',
    fr: 'Lien copié',
    it: 'Link copiato',
    'pt-br': 'Link copiado',
  }),
  linkDescription: wordsWith('invite_link', {
    de: 'Senden Sie ihn der eingeladenen Person. Er wird nur jetzt angezeigt.',
    en: 'Send it to the person you invited. It is shown only now.',
    es: 'Envíalo a la persona invitada. Solo se muestra ahora.',
    fr: 'Envoyez-le à la personne invitée. Il n’est affiché que maintenant.',
    it: 'Invialo alla persona invitata. Viene mostrato solo ora.',
    'pt-br': 'Envie para a pessoa convidada. Ele só aparece agora.',
  }),
  linkTitle: wordsWith('invite_link', {
    de: 'Einladungslink',
    en: 'Invitation link',
    es: 'Enlace de invitación',
    fr: 'Lien d’invitation',
    it: 'Link di invito',
    'pt-br': 'Link do convite',
  }),
  notInvited: wordsWhen(
    sendsInvitations,
    {
      de: 'Die Einladung wurde nicht gesendet',
      en: 'The invitation was not sent',
      es: 'La invitación no se envió',
      fr: 'L’invitation n’a pas été envoyée',
      it: 'L’invito non è stato inviato',
      'pt-br': 'O convite não foi enviado',
    },
    {
      de: 'Die Einladung wurde nicht erstellt',
      en: 'The invitation was not created',
      es: 'La invitación no se creó',
      fr: 'L’invitation n’a pas été créée',
      it: 'L’invito non è stato creato',
      'pt-br': 'O convite não foi criado',
    },
  ),
  phone: wordsWith('invite_to_phone', PHONE_LABEL),
  phoneInvalid: wordsWith('invite_to_phone', PHONE_INVALID),
  phonePlaceholder: wordsWith('invite_to_phone', PHONE_PLACEHOLDER),
  resend: wordsWhen(
    sendsInvitations,
    {
      de: 'Erneut senden',
      en: 'Send again',
      es: 'Reenviar',
      fr: 'Renvoyer',
      it: 'Invia di nuovo',
      'pt-br': 'Reenviar',
    },
    {
      de: 'Neuer Link',
      en: 'New link',
      es: 'Nuevo enlace',
      fr: 'Nouveau lien',
      it: 'Nuovo link',
      'pt-br': 'Novo link',
    },
  ),
  resendDescription: wordsWhen(
    sendsInvitations,
    {
      de: 'Ein neuer Link wird gesendet, der weitere Tage gilt. Der alte funktioniert dann nicht mehr.',
      en: 'A new link goes out, valid for a few more days, and the old one stops working.',
      es: 'Sale un enlace nuevo, válido por unos días más, y el anterior deja de funcionar.',
      fr: 'Un nouveau lien est envoyé, valable quelques jours de plus. L’ancien ne fonctionne plus.',
      it: 'Viene inviato un nuovo link, valido per altri giorni. Il precedente smette di funzionare.',
      'pt-br':
        'Um novo link é enviado, válido por mais alguns dias, e o anterior para de funcionar.',
    },
    {
      de: 'Ein neuer Link gilt weitere Tage, und der alte funktioniert nicht mehr.',
      en: 'A new link is valid for a few more days, and the old one stops working.',
      es: 'Un enlace nuevo vale por unos días más, y el anterior deja de funcionar.',
      fr: 'Un nouveau lien est valable quelques jours de plus, et l’ancien cesse de fonctionner.',
      it: 'Un nuovo link vale per altri giorni, e quello vecchio smette di funzionare.',
      'pt-br':
        'Um novo link vale por mais alguns dias, e o anterior para de funcionar.',
    },
  ),
  resendTitle: wordsWhen(
    sendsInvitations,
    {
      de: 'Einladung an {contact} erneut senden?',
      en: 'Send the invitation to {contact} again?',
      es: '¿Reenviar la invitación a {contact}?',
      fr: 'Renvoyer l’invitation à {contact} ?',
      it: 'Inviare di nuovo l’invito a {contact}?',
      'pt-br': 'Reenviar o convite para {contact}?',
    },
    {
      de: 'Neuen Link für {contact} erstellen?',
      en: 'Create a new link for {contact}?',
      es: '¿Crear un enlace nuevo para {contact}?',
      fr: 'Créer un nouveau lien pour {contact} ?',
      it: 'Creare un nuovo link per {contact}?',
      'pt-br': 'Criar um novo link para {contact}?',
    },
  ),
  resent: wordsWhen(sendsInvitations, {
    de: 'Ein neuer Link ist unterwegs an {contact}',
    en: 'A new link is on its way to {contact}',
    es: 'Un nuevo enlace va en camino a {contact}',
    fr: 'Un nouveau lien est en route vers {contact}',
    it: 'Un nuovo link è in arrivo a {contact}',
    'pt-br': 'Um novo link está a caminho de {contact}',
  }),
  revoke: {
    de: 'Zurückziehen',
    en: 'Revoke',
    es: 'Revocar',
    fr: 'Annuler l’invitation',
    it: 'Revoca',
    'pt-br': 'Cancelar convite',
  },
  revokeDescription: wordsWhen(
    (features) =>
      !features.has('invite_proof') && !features.has('invite_to_phone'),
    {
      de: 'Der Link in der E-Mail funktioniert nicht mehr.',
      en: 'The link in the email stops working.',
      es: 'El enlace del correo deja de funcionar.',
      fr: 'Le lien de l’e-mail ne fonctionnera plus.',
      it: 'Il link nell’email smette di funzionare.',
      'pt-br': 'O link do e-mail para de funcionar.',
    },
    {
      de: 'Der Link funktioniert nicht mehr.',
      en: 'The link stops working.',
      es: 'El enlace deja de funcionar.',
      fr: 'Le lien cesse de fonctionner.',
      it: 'Il link smette di funzionare.',
      'pt-br': 'O link para de funcionar.',
    },
  ),
  revoked: {
    de: 'Die Einladung an {contact} wurde zurückgezogen',
    en: 'The invitation to {contact} was revoked',
    es: 'Se revocó la invitación a {contact}',
    fr: 'L’invitation pour {contact} a été annulée',
    it: 'L’invito a {contact} è stato revocato',
    'pt-br': 'O convite para {contact} foi cancelado',
  },
  revokeTitle: {
    de: 'Einladung an {contact} zurückziehen?',
    en: 'Revoke the invitation to {contact}?',
    es: '¿Revocar la invitación a {contact}?',
    fr: 'Annuler l’invitation pour {contact} ?',
    it: 'Revocare l’invito a {contact}?',
    'pt-br': 'Cancelar o convite para {contact}?',
  },
  role: ROLE,
  rolePlaceholder: {
    de: 'Rolle auswählen',
    en: 'Choose a role',
    es: 'Elige un rol',
    fr: 'Choisissez un rôle',
    it: 'Scegli un ruolo',
    'pt-br': 'Escolha um papel',
  },
  roleRequired: {
    de: 'Wählen Sie die Rolle, die die Person haben wird.',
    en: 'Choose the role they will hold.',
    es: 'Elige el rol que tendrá.',
    fr: 'Choisissez le rôle que la personne aura.',
    it: 'Scegli il ruolo che la persona avrà.',
    'pt-br': 'Escolha o papel que a pessoa terá.',
  },
  roleTooltip: ROLE_TOOLTIP,
  scope: SCOPE,
  search: {
    de: 'Offene Einladungen suchen',
    en: 'Search pending invitations',
    es: 'Buscar invitaciones pendientes',
    fr: 'Rechercher des invitations en attente',
    it: 'Cerca inviti in sospeso',
    'pt-br': 'Pesquisar convites pendentes',
  },
  searchPlaceholder: contactWords(
    {
      both: {
        de: 'Nach E-Mail oder Telefonnummer suchen',
        en: 'Search by email or phone',
        es: 'Busca por correo o teléfono',
        fr: 'Rechercher par e-mail ou téléphone',
        it: 'Cerca per email o telefono',
        'pt-br': 'Pesquise por e-mail ou telefone',
      },
      email: {
        de: 'Nach E-Mail-Adresse suchen',
        en: 'Search by email',
        es: 'Buscar por correo',
        fr: 'Rechercher par adresse e-mail',
        it: 'Cerca per email',
        'pt-br': 'Pesquise por e-mail',
      },
      phone: {
        de: 'Nach Telefonnummer suchen',
        en: 'Search by phone',
        es: 'Busca por teléfono',
        fr: 'Rechercher par téléphone',
        it: 'Cerca per telefono',
        'pt-br': 'Pesquise por telefone',
      },
    },
    INVITED_CONTACTS,
  ),
  send: wordsWhen(
    sendsInvitations,
    {
      de: 'Einladung senden',
      en: 'Send invitation',
      es: 'Enviar invitación',
      fr: 'Envoyer l’invitation',
      it: 'Invia invito',
      'pt-br': 'Enviar convite',
    },
    {
      de: 'Einladung erstellen',
      en: 'Create invitation',
      es: 'Crear invitación',
      fr: 'Créer l’invitation',
      it: 'Crea invito',
      'pt-br': 'Criar convite',
    },
  ),
  sent: wordsWhen(
    sendsInvitations,
    {
      de: 'Gesendet',
      en: 'Sent',
      es: 'Enviada',
      fr: 'Envoi',
      it: 'Inviato',
      'pt-br': 'Enviado',
    },
    {
      de: 'Erstellt',
      en: 'Created',
      es: 'Creada',
      fr: 'Créée',
      it: 'Creato',
      'pt-br': 'Criado',
    },
  ),
  status: {
    accepted: {
      de: 'Angenommen',
      en: 'Accepted',
      es: 'Aceptada',
      fr: 'Acceptée',
      it: 'Accettato',
      'pt-br': 'Aceito',
    },
    expired: {
      de: 'Abgelaufen',
      en: 'Expired',
      es: 'Vencida',
      fr: 'Expirée',
      it: 'Scaduto',
      'pt-br': 'Expirado',
    },
    pending: {
      de: 'Offen',
      en: 'Pending',
      es: 'Pendiente',
      fr: 'En attente',
      it: 'In sospeso',
      'pt-br': 'Pendente',
    },
    revoked: {
      de: 'Zurückgezogen',
      en: 'Revoked',
      es: 'Revocada',
      fr: 'Annulée',
      it: 'Revocato',
      'pt-br': 'Cancelado',
    },
  },
  statusLabel: {
    de: 'Status',
    en: 'Status',
    es: 'Estado',
    fr: 'Statut',
    it: 'Stato',
    'pt-br': 'Situação',
  },
  title: {
    de: 'Einladungen',
    en: 'Invitations',
    es: 'Invitaciones',
    fr: 'Invitations',
    it: 'Inviti',
    'pt-br': 'Convites',
  },
  wholeOrganization: WHOLE_ORGANIZATION,
  workspace: wordsWith('invite_workspace_choice', {
    de: 'Arbeitsbereich',
    en: 'Workspace',
    es: 'Espacio de trabajo',
    fr: 'Espace de travail',
    it: 'Spazio di lavoro',
    'pt-br': 'Espaço de trabalho',
  }),
  workspaceHint: wordsWith('invite_workspace_choice', {
    de: 'Die gesamte Organisation oder einer ihrer Arbeitsbereiche.',
    en: 'The whole organization, or one of its workspaces.',
    es: 'Toda la organización o uno de sus espacios de trabajo.',
    fr: 'Toute l’organisation ou l’un de ses espaces de travail.',
    it: 'L’intera organizzazione o uno dei suoi spazi di lavoro.',
    'pt-br': 'A organização inteira ou um de seus espaços de trabalho.',
  }),
  workspacePlaceholder: wordsWith('invite_workspace_choice', {
    de: 'Gesamte Organisation',
    en: 'Whole organization',
    es: 'Toda la organización',
    fr: 'Toute l’organisation',
    it: 'Intera organizzazione',
    'pt-br': 'Organização inteira',
  }),
  workspaceTooltip: wordsWith('invite_workspace_choice', WORKSPACE_TOOLTIP),
}

/**
 * The words of the roles the product ships, under `iam.shippedRoles.<key>`:
 * the API stores and sends them once, in English (the seed's `SHIPPED_ROLE_SEEDS`
 * of `domains/iam`), so every app says them in the reader's language by the
 * role's key. A role an organization writes is shown as it was written.
 */
export const SHIPPED_ROLES_COPY = {
  admin: wordsWith('company', {
    description: {
      de: 'Alles, was die Rolle Inhaber kann, außer die Organisation zu ändern oder zu löschen.',
      en: 'Everything an owner can do except changing or deleting the organization.',
      es: 'Todo lo que puede hacer un propietario, salvo cambiar o eliminar la organización.',
      fr: 'Tout ce que peut faire un propriétaire, sauf modifier ou supprimer l’organisation.',
      it: 'Tutto ciò che può fare un proprietario, tranne modificare o eliminare l’organizzazione.',
      'pt-br':
        'Tudo o que um proprietário pode fazer, exceto alterar ou excluir a organização.',
    },
    name: {
      de: 'Administrator',
      en: 'Admin',
      es: 'Administrador',
      fr: 'Administrateur',
      it: 'Amministratore',
      'pt-br': 'Administrador',
    },
  }),
  customer: wordsWithout('company', {
    description: {
      de: 'Was eine Person tun kann, sobald sie ein Konto hat.',
      en: 'What a person can do from the moment they have an account.',
      es: 'Lo que puede hacer una persona desde que tiene una cuenta.',
      fr: 'Ce qu’une personne peut faire dès qu’elle a un compte.',
      it: 'Cosa può fare una persona dal momento in cui ha un account.',
      'pt-br': 'O que uma pessoa pode fazer desde que tem uma conta.',
    },
    name: {
      de: 'Kunde',
      en: 'Customer',
      es: 'Cliente',
      fr: 'Client',
      it: 'Cliente',
      'pt-br': 'Cliente',
    },
  }),
  member: wordsWith('company', {
    description: wordsWith(
      'workspaces',
      {
        de: 'Sieht die Organisation und ihre Arbeitsbereiche und pflegt das eigene Konto.',
        en: 'Reads the organization and its workspaces, and keeps their own account.',
        es: 'Consulta la organización y sus espacios de trabajo, y mantiene su propio perfil.',
        fr: 'Consulte l’organisation et ses espaces de travail, et gère son propre compte.',
        it: 'Consulta l’organizzazione e i suoi spazi di lavoro e gestisce il proprio account.',
        'pt-br':
          'Consulta a organização e seus espaços de trabalho, e mantém o próprio perfil.',
      },
      {
        de: 'Sieht die Organisation und pflegt das eigene Konto.',
        en: 'Reads the organization, and keeps their own account.',
        es: 'Consulta la organización y mantiene su propio perfil.',
        fr: 'Consulte l’organisation et gère son propre compte.',
        it: 'Consulta l’organizzazione e gestisce il proprio account.',
        'pt-br': 'Consulta a organização e mantém o próprio perfil.',
      },
    ),
    name: {
      de: 'Mitglied',
      en: 'Member',
      es: 'Miembro',
      fr: 'Membre',
      it: 'Membro',
      'pt-br': 'Membro',
    },
  }),
  operator: {
    description: wordsWith(
      'company',
      {
        de: 'Betreibt die Plattform, über alle Organisationen hinweg.',
        en: 'Operates the platform, across every organization.',
        es: 'Opera la plataforma, en todas las organizaciones.',
        fr: 'Opère la plateforme, pour toutes les organisations.',
        it: 'Gestisce la piattaforma, in tutte le organizzazioni.',
        'pt-br': 'Opera a plataforma, em todas as organizações.',
      },
      {
        de: 'Betreibt die Plattform, über alle Kunden hinweg.',
        en: 'Operates the platform, across every customer.',
        es: 'Opera la plataforma, en todos los clientes.',
        fr: 'Opère la plateforme, pour tous les clients.',
        it: 'Gestisce la piattaforma, per tutti i clienti.',
        'pt-br': 'Opera a plataforma, em todos os clientes.',
      },
    ),
    name: {
      de: 'Betreiber',
      en: 'Operator',
      es: 'Operador',
      fr: 'Opérateur',
      it: 'Operatore',
      'pt-br': 'Operador',
    },
  },
  owner: wordsWith('company', {
    description: {
      de: 'Voller Zugriff auf die Organisation, einschließlich ihrer Mitglieder.',
      en: 'Full access to the organization, including its members.',
      es: 'Acceso total a la organización, incluidos sus miembros.',
      fr: 'Accès complet à l’organisation, y compris à ses membres.',
      it: 'Accesso completo all’organizzazione, inclusi i suoi membri.',
      'pt-br': 'Acesso total à organização, incluindo seus membros.',
    },
    name: {
      de: 'Inhaber',
      en: 'Owner',
      es: 'Propietario',
      fr: 'Propriétaire',
      it: 'Proprietario',
      'pt-br': 'Proprietário',
    },
  }),
} as const satisfies Record<
  string,
  {
    description: Copy
    name: Copy
  }
>

/** The keys of the roles a project with these features ships; every one, when none are given. */
export function shippedRoleKeysOf(
  features?: Features,
): (keyof typeof SHIPPED_ROLES_COPY)[] {
  return Object.keys(
    copyFor(SHIPPED_ROLES_COPY, features),
  ) as (keyof typeof SHIPPED_ROLES_COPY)[]
}

/**
 * The words of the shipped roles in the project's languages, as the seed of
 * `domains/iam` writes them where texts are kept per language: one token per
 * role and field.
 */
export function shippedRoleTextTokens(
  features: Features,
  locales: readonly SupportedLocale[],
): Record<string, string> {
  const words = copyFor(SHIPPED_ROLES_COPY, features) as Record<
    string,
    Record<'description' | 'name', Copy>
  >

  return Object.fromEntries(
    Object.entries(words).flatMap(([key, fields]) =>
      Object.entries(fields).map(([field, copy]) => [
        `__${key.toUpperCase()}_${field.toUpperCase()}_TEXTS__`,
        JSON.stringify(
          Object.fromEntries(
            locales.map((locale) => [
              locale,
              copy[locale],
            ]),
          ),
          null,
          2,
        ),
      ]),
    ),
  )
}

/** What every role gives over the person's own account, the same words in each audience. */
const OWN_ACCOUNT_COPY = {
  'notification_preference.read': wordsWith('notice_preference', {
    description: {
      de: 'Ansehen, welche Benachrichtigungen einen erreichen und wo.',
      en: 'Read which notices reach you, and where.',
      es: 'Consultar qué avisos te llegan y dónde.',
      fr: 'Consulter quelles notifications on reçoit, et où.',
      it: 'Consultare quali avvisi si ricevono e dove.',
      'pt-br': 'Consultar quais avisos chegam até você, e onde.',
    },
    title: {
      de: 'Benachrichtigungseinstellungen ansehen',
      en: 'View notification preferences',
      es: 'Ver preferencias de avisos',
      fr: 'Voir les préférences de notification',
      it: 'Vedere le preferenze degli avvisi',
      'pt-br': 'Ver preferências de avisos',
    },
  }),
  'notification_preference.update': wordsWith('notice_preference', {
    description: {
      de: 'Auswählen, welche Benachrichtigungen einen erreichen und wo.',
      en: 'Choose which notices reach you, and where.',
      es: 'Elegir qué avisos te llegan y dónde.',
      fr: 'Choisir quelles notifications on reçoit, et où.',
      it: 'Scegliere quali avvisi si ricevono e dove.',
      'pt-br': 'Escolher quais avisos chegam até você, e onde.',
    },
    title: {
      de: 'Benachrichtigungseinstellungen ändern',
      en: 'Change notification preferences',
      es: 'Cambiar preferencias de avisos',
      fr: 'Modifier les préférences de notification',
      it: 'Modificare le preferenze degli avvisi',
      'pt-br': 'Alterar preferências de avisos',
    },
  }),
  'notification.mark_all_read': wordsWith('notice_in_app', {
    description: {
      de: 'Alle eigenen Benachrichtigungen als gelesen markieren.',
      en: 'Mark all of your notifications read.',
      es: 'Marcar como leídos todos tus avisos.',
      fr: 'Marquer toutes ses notifications comme lues.',
      it: 'Segnare come letti tutti i propri avvisi.',
      'pt-br': 'Marcar como lidos todos os próprios avisos.',
    },
    title: {
      de: 'Alle Benachrichtigungen als gelesen markieren',
      en: 'Mark every notification read',
      es: 'Marcar todos los avisos como leídos',
      fr: 'Marquer toutes les notifications comme lues',
      it: 'Segnare tutti gli avvisi come letti',
      'pt-br': 'Marcar todos os avisos como lidos',
    },
  }),
  'notification.mark_read': wordsWith('notice_in_app', {
    description: {
      de: 'Eine eigene Benachrichtigung als gelesen markieren.',
      en: 'Mark one of your notifications read.',
      es: 'Marcar como leído uno de tus avisos.',
      fr: 'Marquer une de ses notifications comme lue.',
      it: 'Segnare come letto uno dei propri avvisi.',
      'pt-br': 'Marcar como lido um dos próprios avisos.',
    },
    title: {
      de: 'Benachrichtigung als gelesen markieren',
      en: 'Mark a notification read',
      es: 'Marcar un aviso como leído',
      fr: 'Marquer une notification comme lue',
      it: 'Segnare un avviso come letto',
      'pt-br': 'Marcar um aviso como lido',
    },
  }),
  'notification.mark_unread': wordsWith('notice_in_app', {
    description: {
      de: 'Eine eigene Benachrichtigung wieder als ungelesen markieren.',
      en: 'Mark one of your notifications unread again.',
      es: 'Volver a marcar como no leído uno de tus avisos.',
      fr: 'Marquer de nouveau une de ses notifications comme non lue.',
      it: 'Segnare di nuovo come non letto uno dei propri avvisi.',
      'pt-br': 'Marcar de novo como não lido um dos próprios avisos.',
    },
    title: {
      de: 'Benachrichtigung als ungelesen markieren',
      en: 'Mark a notification unread',
      es: 'Marcar un aviso como no leído',
      fr: 'Marquer une notification comme non lue',
      it: 'Segnare un avviso come non letto',
      'pt-br': 'Marcar um aviso como não lido',
    },
  }),
  'notification.read': wordsWith('notice_in_app', {
    description: {
      de: 'Die eigenen Benachrichtigungen lesen.',
      en: 'Read your own notifications.',
      es: 'Leer tus propios avisos.',
      fr: 'Lire ses propres notifications.',
      it: 'Leggere i propri avvisi.',
      'pt-br': 'Ler os próprios avisos.',
    },
    title: {
      de: 'Benachrichtigungen ansehen',
      en: 'View notifications',
      es: 'Ver avisos',
      fr: 'Voir les notifications',
      it: 'Vedere gli avvisi',
      'pt-br': 'Ver avisos',
    },
  }),
  'profile.change_email': wordsWith('email_proof', {
    description: {
      de: 'Das eigene Konto auf eine andere E-Mail-Adresse umstellen, bestätigt durch einen Code.',
      en: 'Move your own account to another e-mail, proved by a code.',
      es: 'Mover tu propia cuenta a otro correo, comprobado con un código.',
      fr: 'Passer son propre compte à une autre adresse e-mail, confirmée par un code.',
      it: 'Spostare il proprio account su un’altra email, confermata da un codice.',
      'pt-br':
        'Mover a própria conta para outro e-mail, comprovado por um código.',
    },
    title: {
      de: 'E-Mail-Adresse ändern',
      en: 'Change e-mail',
      es: 'Cambiar correo',
      fr: 'Modifier l’adresse e-mail',
      it: 'Modificare l’email',
      'pt-br': 'Alterar e-mail',
    },
  }),
  'profile.change_password': wordsWith('sign_in_password', {
    description: {
      de: 'Ein neues Passwort für das eigene Konto festlegen.',
      en: 'Set a new password for your own account.',
      es: 'Definir una nueva contraseña para tu propia cuenta.',
      fr: 'Définir un nouveau mot de passe pour son propre compte.',
      it: 'Impostare una nuova password per il proprio account.',
      'pt-br': 'Definir uma nova senha para a própria conta.',
    },
    title: {
      de: 'Passwort ändern',
      en: 'Change password',
      es: 'Cambiar contraseña',
      fr: 'Modifier le mot de passe',
      it: 'Modificare la password',
      'pt-br': 'Alterar senha',
    },
  }),
  'profile.change_phone': wordsWith('phone_proof', {
    description: {
      de: 'Das eigene Konto auf eine andere Telefonnummer umstellen, bestätigt durch einen Code.',
      en: 'Move your own account to another phone, proved by a code.',
      es: 'Mover tu propia cuenta a otro teléfono, comprobado con un código.',
      fr: 'Passer son propre compte à un autre téléphone, confirmé par un code.',
      it: 'Spostare il proprio account su un altro telefono, confermato da un codice.',
      'pt-br':
        'Mover a própria conta para outro telefone, comprovado por um código.',
    },
    title: {
      de: 'Telefonnummer ändern',
      en: 'Change phone',
      es: 'Cambiar teléfono',
      fr: 'Modifier le téléphone',
      it: 'Modificare il telefono',
      'pt-br': 'Alterar telefone',
    },
  }),
  'profile.confirm_email': wordsWith('email_verification', {
    description: {
      de: 'Die eigene E-Mail-Adresse mit dem zugesandten Code bestätigen.',
      en: 'Confirm your own e-mail with the code sent to it.',
      es: 'Confirmar tu propio correo con el código recibido.',
      fr: 'Confirmer sa propre adresse e-mail avec le code reçu.',
      it: 'Confermare la propria email con il codice ricevuto.',
      'pt-br': 'Confirmar o próprio e-mail com o código recebido.',
    },
    title: {
      de: 'Code der E-Mail-Adresse eingeben',
      en: 'Confirm e-mail with the code',
      es: 'Confirmar correo con el código',
      fr: 'Confirmer l’adresse e-mail avec le code',
      it: 'Confermare l’email con il codice',
      'pt-br': 'Confirmar e-mail com o código',
    },
  }),
  'profile.confirm_email_change': wordsWith('email_proof', {
    description: {
      de: 'Das eigene Konto mit dem zugesandten Code auf die neue E-Mail-Adresse umstellen.',
      en: 'Move your own account to the new e-mail, with the code sent to it.',
      es: 'Mover tu propia cuenta al nuevo correo con el código recibido.',
      fr: 'Passer son propre compte à la nouvelle adresse e-mail avec le code reçu.',
      it: 'Spostare il proprio account sulla nuova email con il codice ricevuto.',
      'pt-br':
        'Mover a própria conta para o novo e-mail com o código recebido.',
    },
    title: {
      de: 'Neue E-Mail-Adresse bestätigen',
      en: 'Confirm the new e-mail',
      es: 'Confirmar el nuevo correo',
      fr: 'Confirmer la nouvelle adresse e-mail',
      it: 'Confermare la nuova email',
      'pt-br': 'Confirmar o novo e-mail',
    },
  }),
  'profile.confirm_phone_change': wordsWith('phone_proof', {
    description: {
      de: 'Das eigene Konto mit dem zugesandten Code auf die neue Telefonnummer umstellen.',
      en: 'Move your own account to the new phone, with the code sent to it.',
      es: 'Mover tu propia cuenta al nuevo teléfono con el código recibido.',
      fr: 'Passer son propre compte au nouveau téléphone avec le code reçu.',
      it: 'Spostare il proprio account sul nuovo telefono con il codice ricevuto.',
      'pt-br':
        'Mover a própria conta para o novo telefone com o código recebido.',
    },
    title: {
      de: 'Neue Telefonnummer bestätigen',
      en: 'Confirm the new phone',
      es: 'Confirmar el nuevo teléfono',
      fr: 'Confirmer le nouveau téléphone',
      it: 'Confermare il nuovo telefono',
      'pt-br': 'Confirmar o novo telefone',
    },
  }),
  'profile.delete_account': {
    description: {
      de: 'Das eigene Konto endgültig löschen.',
      en: 'Delete your own account for good.',
      es: 'Eliminar tu propia cuenta de forma definitiva.',
      fr: 'Supprimer définitivement son propre compte.',
      it: 'Eliminare definitivamente il proprio account.',
      'pt-br': 'Excluir a própria conta em definitivo.',
    },
    title: {
      de: 'Konto löschen',
      en: 'Delete account',
      es: 'Eliminar la cuenta',
      fr: 'Supprimer le compte',
      it: 'Eliminare l’account',
      'pt-br': 'Excluir conta',
    },
  },
  'profile.read': {
    description: {
      de: 'Das eigene Profil ansehen.',
      en: 'Read your own profile.',
      es: 'Consultar tu propio perfil.',
      fr: 'Consulter son propre profil.',
      it: 'Consultare il proprio profilo.',
      'pt-br': 'Consultar o próprio perfil.',
    },
    title: {
      de: 'Profil ansehen',
      en: 'View profile',
      es: 'Ver perfil',
      fr: 'Voir le profil',
      it: 'Vedere il profilo',
      'pt-br': 'Ver perfil',
    },
  },
  'profile.unlink_social_identity': wordsWith('sign_in_social', {
    description: {
      de: 'Einen Anbieter trennen, über den man sich beim eigenen Konto anmeldet.',
      en: 'Unlink a provider that signs your own account in.',
      es: 'Desvincular un proveedor con el que entras en tu propia cuenta.',
      fr: 'Dissocier un fournisseur qui connecte à son propre compte.',
      it: 'Scollegare un provider con cui si accede al proprio account.',
      'pt-br': 'Desvincular um provedor que entra na própria conta.',
    },
    title: {
      de: 'Anmeldung über Anbieter trennen',
      en: 'Unlink a provider sign-in',
      es: 'Desvincular el acceso con proveedor',
      fr: 'Dissocier la connexion par un fournisseur',
      it: 'Scollegare l’accesso con un provider',
      'pt-br': 'Desvincular entrada por provedor',
    },
  }),
  'profile.update': {
    description: {
      de: 'Das eigene Profil ändern.',
      en: 'Change your own profile.',
      es: 'Cambiar tu propio perfil.',
      fr: 'Modifier son propre profil.',
      it: 'Modificare il proprio profilo.',
      'pt-br': 'Alterar o próprio perfil.',
    },
    title: {
      de: 'Profil bearbeiten',
      en: 'Edit profile',
      es: 'Editar perfil',
      fr: 'Modifier le profil',
      it: 'Modificare il profilo',
      'pt-br': 'Editar perfil',
    },
  },
  'profile.verify_email': wordsWith('email_verification', {
    description: {
      de: 'Die eigene E-Mail-Adresse mit einem Code bestätigen.',
      en: 'Prove your own e-mail with a code.',
      es: 'Comprobar tu propio correo con un código.',
      fr: 'Confirmer sa propre adresse e-mail avec un code.',
      it: 'Confermare la propria email con un codice.',
      'pt-br': 'Comprovar o próprio e-mail com um código.',
    },
    title: {
      de: 'E-Mail-Adresse bestätigen',
      en: 'Verify e-mail',
      es: 'Confirmar correo',
      fr: 'Confirmer l’adresse e-mail',
      it: 'Confermare l’email',
      'pt-br': 'Confirmar e-mail',
    },
  }),
  'session.read': {
    description: {
      de: 'Ansehen, wo das eigene Konto angemeldet ist.',
      en: 'Read where your own account is signed in.',
      es: 'Consultar dónde está abierta tu propia cuenta.',
      fr: 'Consulter où son propre compte est connecté.',
      it: 'Consultare dove il proprio account è connesso.',
      'pt-br': 'Consultar onde a própria conta está aberta.',
    },
    title: {
      de: 'Sitzungen ansehen',
      en: 'View sessions',
      es: 'Ver sesiones',
      fr: 'Voir les sessions',
      it: 'Vedere le sessioni',
      'pt-br': 'Ver sessões',
    },
  },
  'session.revoke': {
    description: {
      de: 'Ein eigenes Gerät abmelden.',
      en: 'Sign one of your own devices out.',
      es: 'Cerrar la sesión de uno de tus dispositivos.',
      fr: 'Déconnecter un de ses propres appareils.',
      it: 'Disconnettere uno dei propri dispositivi.',
      'pt-br': 'Encerrar a sessão de um dos próprios aparelhos.',
    },
    title: {
      de: 'Gerät abmelden',
      en: 'Sign a device out',
      es: 'Cerrar una sesión',
      fr: 'Déconnecter un appareil',
      it: 'Disconnettere un dispositivo',
      'pt-br': 'Encerrar uma sessão',
    },
  },
  'session.revoke_others': {
    description: {
      de: 'Alle anderen eigenen Geräte abmelden.',
      en: 'Sign every other device of yours out.',
      es: 'Cerrar la sesión de todos tus otros dispositivos.',
      fr: 'Déconnecter tous ses autres appareils.',
      it: 'Disconnettere tutti gli altri propri dispositivi.',
      'pt-br': 'Encerrar a sessão de todos os outros próprios aparelhos.',
    },
    title: {
      de: 'Andere Geräte abmelden',
      en: 'Sign other devices out',
      es: 'Cerrar las otras sesiones',
      fr: 'Déconnecter les autres appareils',
      it: 'Disconnettere gli altri dispositivi',
      'pt-br': 'Encerrar as outras sessões',
    },
  },
} as const satisfies Record<
  string,
  {
    description: Copy
    title: Copy
  }
>

/**
 * The words of the permissions the product ships, by key (`PERMISSIONS` of
 * `domains/iam`, `<audience>:<resource>.<action>`): the API stores and sends
 * each title and description once, in English, so the role editor says them
 * in the reader's language. In the catalogue they nest as
 * `iam.shippedPermissions.<audience>.<resource>.<action>.title` (and
 * `.description`), since use-intl reads a `.` in a key as nesting.
 */
export const SHIPPED_PERMISSIONS_COPY = {
  'backoffice:audit.read': wordsWith('audit', {
    description: {
      de: 'Lesen, was auf der Plattform getan wurde und von wem.',
      en: 'Read what was done across the platform, and by whom.',
      es: 'Leer qué se hizo en la plataforma y quién lo hizo.',
      fr: 'Lire ce qui a été fait sur la plateforme, et par qui.',
      it: 'Leggere cosa è stato fatto sulla piattaforma e da chi.',
      'pt-br': 'Ler o que foi feito na plataforma, e por quem.',
    },
    title: {
      de: 'Verlauf ansehen',
      en: 'View history',
      es: 'Ver el historial',
      fr: 'Voir l’historique',
      it: 'Vedere la cronologia',
      'pt-br': 'Ver histórico',
    },
  }),
  'backoffice:invitation.resend': {
    description: {
      de: 'Eine Einladung mit einem neuen Link erneut senden.',
      en: 'Send an invitation again, with a new link.',
      es: 'Reenviar una invitación, con un enlace nuevo.',
      fr: 'Renvoyer une invitation, avec un nouveau lien.',
      it: 'Inviare di nuovo un invito, con un nuovo link.',
      'pt-br': 'Reenviar um convite, com um novo link.',
    },
    title: {
      de: 'Einladungen erneut senden',
      en: 'Resend invitations',
      es: 'Reenviar invitaciones',
      fr: 'Renvoyer des invitations',
      it: 'Inviare di nuovo gli inviti',
      'pt-br': 'Reenviar convites',
    },
  },
  'backoffice:invitation.revoke': {
    description: {
      de: 'Eine offene Einladung zurückziehen.',
      en: 'Withdraw a pending invitation.',
      es: 'Retirar una invitación pendiente.',
      fr: 'Annuler une invitation en attente.',
      it: 'Ritirare un invito in sospeso.',
      'pt-br': 'Retirar um convite pendente.',
    },
    title: {
      de: 'Einladungen zurückziehen',
      en: 'Revoke invitations',
      es: 'Revocar invitaciones',
      fr: 'Annuler des invitations',
      it: 'Revocare inviti',
      'pt-br': 'Revogar convites',
    },
  },
  'backoffice:member.change_role': {
    description: {
      de: 'Die Rolle eines Mitglieds ändern.',
      en: 'Change the role a member holds.',
      es: 'Cambiar el rol que tiene un miembro.',
      fr: 'Changer le rôle d’un membre.',
      it: 'Cambiare il ruolo di un membro.',
      'pt-br': 'Alterar o papel de um membro.',
    },
    title: {
      de: 'Rollen von Mitgliedern ändern',
      en: 'Change member roles',
      es: 'Cambiar el rol de miembros',
      fr: 'Changer le rôle des membres',
      it: 'Cambiare il ruolo dei membri',
      'pt-br': 'Alterar papel de membros',
    },
  },
  'backoffice:member.invite': {
    description: {
      de: 'Eine Person ins Team einladen.',
      en: 'Invite a person to the team.',
      es: 'Invitar a una persona al equipo.',
      fr: 'Inviter une personne dans l’équipe.',
      it: 'Invitare una persona nel team.',
      'pt-br': 'Convidar uma pessoa para a equipe.',
    },
    title: {
      de: 'Personen einladen',
      en: 'Invite people',
      es: 'Invitar personas',
      fr: 'Inviter des personnes',
      it: 'Invitare persone',
      'pt-br': 'Convidar pessoas',
    },
  },
  'backoffice:member.read': {
    description: {
      de: 'Die Mitglieder des Teams ansehen.',
      en: 'Read the members of the team.',
      es: 'Consultar los miembros del equipo.',
      fr: 'Consulter les membres de l’équipe.',
      it: 'Consultare i membri del team.',
      'pt-br': 'Consultar os membros da equipe.',
    },
    title: {
      de: 'Mitglieder ansehen',
      en: 'View members',
      es: 'Ver miembros',
      fr: 'Voir les membres',
      it: 'Vedere i membri',
      'pt-br': 'Ver membros',
    },
  },
  'backoffice:member.remove': {
    description: {
      de: 'Eine Person aus dem Team entfernen.',
      en: 'Withdraw a person from the team.',
      es: 'Retirar a una persona del equipo.',
      fr: 'Retirer une personne de l’équipe.',
      it: 'Rimuovere una persona dal team.',
      'pt-br': 'Retirar uma pessoa da equipe.',
    },
    title: {
      de: 'Mitglieder entfernen',
      en: 'Remove members',
      es: 'Quitar miembros',
      fr: 'Retirer des membres',
      it: 'Rimuovere membri',
      'pt-br': 'Remover membros',
    },
  },
  'backoffice:notification_preference.read':
    OWN_ACCOUNT_COPY['notification_preference.read'],
  'backoffice:notification_preference.update':
    OWN_ACCOUNT_COPY['notification_preference.update'],
  'backoffice:notification.mark_all_read':
    OWN_ACCOUNT_COPY['notification.mark_all_read'],
  'backoffice:notification.mark_read':
    OWN_ACCOUNT_COPY['notification.mark_read'],
  'backoffice:notification.mark_unread':
    OWN_ACCOUNT_COPY['notification.mark_unread'],
  'backoffice:notification.read': OWN_ACCOUNT_COPY['notification.read'],
  'backoffice:organization_invitation.create': wordsWith(
    'company_invite_only',
    {
      description: {
        de: 'Den ersten Inhaber einer Organisation ohne Mitglieder einladen.',
        en: 'Invite the first owner of an organization nobody joined.',
        es: 'Invitar al primer propietario de una organización sin miembros.',
        fr: 'Inviter le premier propriétaire d’une organisation sans membres.',
        it: 'Invitare il primo proprietario di un’organizzazione senza membri.',
        'pt-br':
          'Convidar o primeiro proprietário de uma organização sem membros.',
      },
      title: {
        de: 'Ersten Inhaber einladen',
        en: 'Invite the first owner',
        es: 'Invitar al primer propietario',
        fr: 'Inviter le premier propriétaire',
        it: 'Invitare il primo proprietario',
        'pt-br': 'Convidar o primeiro proprietário',
      },
    },
  ),
  'backoffice:organization_invitation.resend': wordsWith(
    'company_invite_only',
    {
      description: {
        de: 'Eine Einladung einer Organisation mit neuem Link erneut senden.',
        en: 'Send an invitation of an organization again, with a new link.',
        es: 'Reenviar una invitación de una organización, con un enlace nuevo.',
        fr: 'Renvoyer une invitation d’une organisation, avec un nouveau lien.',
        it: 'Inviare di nuovo un invito di un’organizzazione, con un nuovo link.',
        'pt-br': 'Reenviar um convite de uma organização, com um link novo.',
      },
      title: {
        de: 'Einladungen einer Organisation erneut senden',
        en: 'Resend an organization’s invitations',
        es: 'Reenviar invitaciones de una organización',
        fr: 'Renvoyer les invitations d’une organisation',
        it: 'Reinviare gli inviti di un’organizzazione',
        'pt-br': 'Reenviar convites de uma organização',
      },
    },
  ),
  'backoffice:organization_invitation.revoke': wordsWith(
    'company_invite_only',
    {
      description: {
        de: 'Eine offene Einladung einer Organisation zurückziehen.',
        en: 'Withdraw a pending invitation of an organization.',
        es: 'Retirar una invitación pendiente de una organización.',
        fr: 'Retirer une invitation en attente d’une organisation.',
        it: 'Ritirare un invito in sospeso di un’organizzazione.',
        'pt-br': 'Cancelar um convite pendente de uma organização.',
      },
      title: {
        de: 'Einladungen einer Organisation widerrufen',
        en: 'Revoke an organization’s invitations',
        es: 'Revocar invitaciones de una organización',
        fr: 'Révoquer les invitations d’une organisation',
        it: 'Revocare gli inviti di un’organizzazione',
        'pt-br': 'Revogar convites de uma organização',
      },
    },
  ),
  'backoffice:organization.create': wordsWith('company_invite_only', {
    description: {
      de: 'Eine Organisation anlegen und ihren ersten Inhaber einladen.',
      en: 'Create an organization and invite its first owner.',
      es: 'Crear una organización e invitar a su primer propietario.',
      fr: 'Créer une organisation et inviter son premier propriétaire.',
      it: 'Creare un’organizzazione e invitare il suo primo proprietario.',
      'pt-br': 'Criar uma organização e convidar o primeiro proprietário dela.',
    },
    title: {
      de: 'Organisationen anlegen',
      en: 'Create organizations',
      es: 'Crear organizaciones',
      fr: 'Créer des organisations',
      it: 'Creare organizzazioni',
      'pt-br': 'Criar organizações',
    },
  }),
  'backoffice:organization.read': wordsWith('company', {
    description: {
      de: 'Alle Organisationen der Plattform ansehen.',
      en: 'Read every organization on the platform.',
      es: 'Consultar todas las organizaciones de la plataforma.',
      fr: 'Consulter toutes les organisations de la plateforme.',
      it: 'Consultare tutte le organizzazioni della piattaforma.',
      'pt-br': 'Consultar todas as organizações da plataforma.',
    },
    title: {
      de: 'Organisationen ansehen',
      en: 'View organizations',
      es: 'Ver organizaciones',
      fr: 'Voir les organisations',
      it: 'Vedere le organizzazioni',
      'pt-br': 'Ver organizações',
    },
  }),
  'backoffice:organization.reinstate': wordsWith('company', {
    description: {
      de: 'Eine gesperrte Organisation wieder öffnen.',
      en: 'Open a suspended organization again.',
      es: 'Volver a abrir una organización suspendida.',
      fr: 'Rouvrir une organisation suspendue.',
      it: 'Riaprire un’organizzazione sospesa.',
      'pt-br': 'Reabrir uma organização suspensa.',
    },
    title: {
      de: 'Organisationen wieder aktivieren',
      en: 'Reinstate organizations',
      es: 'Reactivar organizaciones',
      fr: 'Réactiver des organisations',
      it: 'Riattivare organizzazioni',
      'pt-br': 'Reativar organizações',
    },
  }),
  'backoffice:organization.suspend': wordsWith('company', {
    description: {
      de: 'Eine Organisation für alle darin schließen.',
      en: 'Close an organization to everyone in it.',
      es: 'Cerrar una organización para todos sus miembros.',
      fr: 'Fermer une organisation à tous ses membres.',
      it: 'Chiudere un’organizzazione a tutti i suoi membri.',
      'pt-br': 'Fechar uma organização para todos dela.',
    },
    title: {
      de: 'Organisationen sperren',
      en: 'Suspend organizations',
      es: 'Suspender organizaciones',
      fr: 'Suspendre des organisations',
      it: 'Sospendere organizzazioni',
      'pt-br': 'Suspender organizações',
    },
  }),
  'backoffice:profile.change_email': OWN_ACCOUNT_COPY['profile.change_email'],
  'backoffice:profile.change_password':
    OWN_ACCOUNT_COPY['profile.change_password'],
  'backoffice:profile.change_phone': OWN_ACCOUNT_COPY['profile.change_phone'],
  'backoffice:profile.confirm_email': OWN_ACCOUNT_COPY['profile.confirm_email'],
  'backoffice:profile.confirm_email_change':
    OWN_ACCOUNT_COPY['profile.confirm_email_change'],
  'backoffice:profile.confirm_phone_change':
    OWN_ACCOUNT_COPY['profile.confirm_phone_change'],
  'backoffice:profile.delete_account':
    OWN_ACCOUNT_COPY['profile.delete_account'],
  'backoffice:profile.read': OWN_ACCOUNT_COPY['profile.read'],
  'backoffice:profile.unlink_social_identity':
    OWN_ACCOUNT_COPY['profile.unlink_social_identity'],
  'backoffice:profile.update': OWN_ACCOUNT_COPY['profile.update'],
  'backoffice:profile.verify_email': OWN_ACCOUNT_COPY['profile.verify_email'],
  'backoffice:role.create': {
    description: wordsWith(
      'company',
      {
        de: 'Eine Rolle für das Team oder für die Kunden erstellen.',
        en: 'Create a role for the team or for the customers.',
        es: 'Crear un rol para el equipo o para los clientes.',
        fr: 'Créer un rôle pour l’équipe ou pour les clients.',
        it: 'Creare un ruolo per il team o per i clienti.',
        'pt-br': 'Criar um papel para a equipe ou para os clientes.',
      },
      {
        de: 'Eine Rolle für das Team erstellen.',
        en: 'Create a role for the team.',
        es: 'Crear un rol para el equipo.',
        fr: 'Créer un rôle pour l’équipe.',
        it: 'Creare un ruolo per il team.',
        'pt-br': 'Criar um papel para a equipe.',
      },
    ),
    title: {
      de: 'Rollen erstellen',
      en: 'Create roles',
      es: 'Crear roles',
      fr: 'Créer des rôles',
      it: 'Creare ruoli',
      'pt-br': 'Criar papéis',
    },
  },
  'backoffice:role.delete': {
    description: {
      de: 'Eine Rolle löschen, die niemand hat.',
      en: 'Delete a role that nobody holds.',
      es: 'Eliminar un rol que nadie tiene.',
      fr: 'Supprimer un rôle que personne n’a.',
      it: 'Eliminare un ruolo che nessuno ha.',
      'pt-br': 'Excluir um papel que ninguém tem.',
    },
    title: {
      de: 'Rollen löschen',
      en: 'Delete roles',
      es: 'Eliminar roles',
      fr: 'Supprimer des rôles',
      it: 'Eliminare ruoli',
      'pt-br': 'Excluir papéis',
    },
  },
  'backoffice:role.read': {
    description: {
      de: 'Die Rollen des Teams und der Kunden ansehen.',
      en: 'Read the roles of the team and of the customers.',
      es: 'Consultar los roles del equipo y de los clientes.',
      fr: 'Consulter les rôles de l’équipe et des clients.',
      it: 'Consultare i ruoli del team e dei clienti.',
      'pt-br': 'Consultar os papéis da equipe e dos clientes.',
    },
    title: {
      de: 'Rollen ansehen',
      en: 'View roles',
      es: 'Ver roles',
      fr: 'Voir les rôles',
      it: 'Vedere i ruoli',
      'pt-br': 'Ver papéis',
    },
  },
  'backoffice:role.update': {
    description: {
      de: 'Den Namen und die Berechtigungen einer Rolle ändern.',
      en: 'Change the name and the permissions of a role.',
      es: 'Cambiar el nombre y los permisos de un rol.',
      fr: 'Modifier le nom et les autorisations d’un rôle.',
      it: 'Modificare il nome e i permessi di un ruolo.',
      'pt-br': 'Alterar o nome e as permissões de um papel.',
    },
    title: {
      de: 'Rollen bearbeiten',
      en: 'Edit roles',
      es: 'Editar roles',
      fr: 'Modifier les rôles',
      it: 'Modificare i ruoli',
      'pt-br': 'Editar papéis',
    },
  },
  'backoffice:session.read': OWN_ACCOUNT_COPY['session.read'],
  'backoffice:session.revoke': OWN_ACCOUNT_COPY['session.revoke'],
  'backoffice:session.revoke_others': OWN_ACCOUNT_COPY['session.revoke_others'],
  'backoffice:user.create': wordsWith('customer_by_team', {
    description: {
      de: 'Ein Konto für eine Kundin oder einen Kunden anlegen.',
      en: 'Open an account for a customer.',
      es: 'Abrir una cuenta para un cliente.',
      fr: 'Ouvrir un compte pour un client.',
      it: 'Aprire un account per un cliente.',
      'pt-br': 'Abrir a conta de um cliente.',
    },
    title: {
      de: 'Kunden anlegen',
      en: 'Register customers',
      es: 'Registrar clientes',
      fr: 'Enregistrer des clients',
      it: 'Registrare clienti',
      'pt-br': 'Cadastrar clientes',
    },
  }),
  'backoffice:user.read': {
    description: {
      de: 'Alle Personen der Plattform ansehen.',
      en: 'Read every person on the platform.',
      es: 'Consultar todas las personas de la plataforma.',
      fr: 'Consulter toutes les personnes de la plateforme.',
      it: 'Consultare tutte le persone della piattaforma.',
      'pt-br': 'Consultar todas as pessoas da plataforma.',
    },
    title: {
      de: 'Personen ansehen',
      en: 'View people',
      es: 'Ver personas',
      fr: 'Voir les personnes',
      it: 'Vedere le persone',
      'pt-br': 'Ver pessoas',
    },
  },
  'console:audit.read': wordsWith(
    'audit',
    wordsWith('company', {
      description: {
        de: 'Lesen, was in der Organisation getan wurde und von wem.',
        en: 'Read what was done in the organization, and by whom.',
        es: 'Leer qué se hizo en la organización y quién lo hizo.',
        fr: 'Lire ce qui a été fait dans l’organisation, et par qui.',
        it: 'Leggere cosa è stato fatto nell’organizzazione e da chi.',
        'pt-br': 'Ler o que foi feito na organização, e por quem.',
      },
      title: {
        de: 'Verlauf ansehen',
        en: 'View history',
        es: 'Ver el historial',
        fr: 'Voir l’historique',
        it: 'Vedere la cronologia',
        'pt-br': 'Ver histórico',
      },
    }),
  ),
  'console:invitation.resend': wordsWith('company', {
    description: {
      de: 'Eine Einladung mit einem neuen Link erneut senden.',
      en: 'Send an invitation again, with a new link.',
      es: 'Reenviar una invitación, con un enlace nuevo.',
      fr: 'Renvoyer une invitation, avec un nouveau lien.',
      it: 'Inviare di nuovo un invito, con un nuovo link.',
      'pt-br': 'Reenviar um convite, com um novo link.',
    },
    title: {
      de: 'Einladungen erneut senden',
      en: 'Resend invitations',
      es: 'Reenviar invitaciones',
      fr: 'Renvoyer des invitations',
      it: 'Inviare di nuovo gli inviti',
      'pt-br': 'Reenviar convites',
    },
  }),
  'console:invitation.revoke': wordsWith('company', {
    description: {
      de: 'Eine offene Einladung zurückziehen.',
      en: 'Withdraw a pending invitation.',
      es: 'Retirar una invitación pendiente.',
      fr: 'Annuler une invitation en attente.',
      it: 'Ritirare un invito in sospeso.',
      'pt-br': 'Retirar um convite pendente.',
    },
    title: {
      de: 'Einladungen zurückziehen',
      en: 'Revoke invitations',
      es: 'Revocar invitaciones',
      fr: 'Annuler des invitations',
      it: 'Revocare inviti',
      'pt-br': 'Revogar convites',
    },
  }),
  'console:member.change_role': wordsWith('company', {
    description: {
      de: 'Die Rolle eines Mitglieds ändern.',
      en: 'Change the role a member holds.',
      es: 'Cambiar el rol que tiene un miembro.',
      fr: 'Changer le rôle d’un membre.',
      it: 'Cambiare il ruolo di un membro.',
      'pt-br': 'Alterar o papel de um membro.',
    },
    title: {
      de: 'Rollen von Mitgliedern ändern',
      en: 'Change member roles',
      es: 'Cambiar el rol de miembros',
      fr: 'Changer le rôle des membres',
      it: 'Cambiare il ruolo dei membri',
      'pt-br': 'Alterar papel de membros',
    },
  }),
  'console:member.invite': wordsWith('company', {
    description: {
      de: 'Eine Person in die Organisation einladen.',
      en: 'Invite a person to the organization.',
      es: 'Invitar a una persona a la organización.',
      fr: 'Inviter une personne dans l’organisation.',
      it: 'Invitare una persona nell’organizzazione.',
      'pt-br': 'Convidar uma pessoa para a organização.',
    },
    title: {
      de: 'Personen einladen',
      en: 'Invite people',
      es: 'Invitar personas',
      fr: 'Inviter des personnes',
      it: 'Invitare persone',
      'pt-br': 'Convidar pessoas',
    },
  }),
  'console:member.read': wordsWith('company', {
    description: {
      de: 'Die Mitglieder der Organisation ansehen.',
      en: 'Read the members of the organization.',
      es: 'Consultar los miembros de la organización.',
      fr: 'Consulter les membres de l’organisation.',
      it: 'Consultare i membri dell’organizzazione.',
      'pt-br': 'Consultar os membros da organização.',
    },
    title: {
      de: 'Mitglieder ansehen',
      en: 'View members',
      es: 'Ver miembros',
      fr: 'Voir les membres',
      it: 'Vedere i membri',
      'pt-br': 'Ver membros',
    },
  }),
  'console:member.remove': wordsWith('company', {
    description: {
      de: 'Eine Person aus der Organisation entfernen.',
      en: 'Withdraw a person from the organization.',
      es: 'Retirar a una persona de la organización.',
      fr: 'Retirer une personne de l’organisation.',
      it: 'Rimuovere una persona dall’organizzazione.',
      'pt-br': 'Retirar uma pessoa da organização.',
    },
    title: {
      de: 'Mitglieder entfernen',
      en: 'Remove members',
      es: 'Quitar miembros',
      fr: 'Retirer des membres',
      it: 'Rimuovere membri',
      'pt-br': 'Remover membros',
    },
  }),
  'console:notification_preference.read': wordsWith(
    'company',
    OWN_ACCOUNT_COPY['notification_preference.read'],
  ),
  'console:notification_preference.update': wordsWith(
    'company',
    OWN_ACCOUNT_COPY['notification_preference.update'],
  ),
  'console:notification.mark_all_read': wordsWith(
    'company',
    OWN_ACCOUNT_COPY['notification.mark_all_read'],
  ),
  'console:notification.mark_read': wordsWith(
    'company',
    OWN_ACCOUNT_COPY['notification.mark_read'],
  ),
  'console:notification.mark_unread': wordsWith(
    'company',
    OWN_ACCOUNT_COPY['notification.mark_unread'],
  ),
  'console:notification.read': wordsWith(
    'company',
    OWN_ACCOUNT_COPY['notification.read'],
  ),
  'console:organization.create': wordsWith(
    'company',
    wordsWith('open_sign_up', {
      description: {
        de: 'Eine weitere Organisation gründen, die Ihnen gehört.',
        en: 'Found another organization, owned by you.',
        es: 'Fundar otra organización, de tu propiedad.',
        fr: 'Créer une autre organisation, dont vous êtes propriétaire.',
        it: 'Creare un’altra organizzazione, di tua proprietà.',
        'pt-br': 'Fundar outra organização, de sua propriedade.',
      },
      title: {
        de: 'Organisationen erstellen',
        en: 'Create organizations',
        es: 'Crear organizaciones',
        fr: 'Créer des organisations',
        it: 'Creare organizzazioni',
        'pt-br': 'Criar organizações',
      },
    }),
  ),

  'console:organization.delete': wordsWith('company', {
    description: wordsWith(
      'workspaces',
      {
        de: 'Die Organisation mit ihren Arbeitsbereichen und Mitgliedern löschen.',
        en: 'Delete the organization, with its workspaces and members.',
        es: 'Eliminar la organización, con sus espacios de trabajo y miembros.',
        fr: 'Supprimer l’organisation, avec ses espaces de travail et ses membres.',
        it: 'Eliminare l’organizzazione, con i suoi spazi di lavoro e membri.',
        'pt-br':
          'Excluir a organização, com seus espaços de trabalho e membros.',
      },
      {
        de: 'Die Organisation mit ihren Mitgliedern löschen.',
        en: 'Delete the organization, with its members.',
        es: 'Eliminar la organización, con sus miembros.',
        fr: 'Supprimer l’organisation, avec ses membres.',
        it: 'Eliminare l’organizzazione, con i suoi membri.',
        'pt-br': 'Excluir a organização, com seus membros.',
      },
    ),
    title: {
      de: 'Organisation löschen',
      en: 'Delete organization',
      es: 'Eliminar organización',
      fr: 'Supprimer l’organisation',
      it: 'Eliminare l’organizzazione',
      'pt-br': 'Excluir organização',
    },
  }),
  'console:organization.list': wordsWith('company', {
    description: {
      de: 'Die Organisationen auflisten, zu denen das eigene Konto gehört.',
      en: 'List the organizations your own account belongs to.',
      es: 'Listar las organizaciones a las que pertenece tu propia cuenta.',
      fr: 'Lister les organisations auxquelles appartient son propre compte.',
      it: 'Elencare le organizzazioni a cui appartiene il proprio account.',
      'pt-br': 'Listar as organizações de que a própria conta faz parte.',
    },
    title: {
      de: 'Organisationen auflisten',
      en: 'List organizations',
      es: 'Listar organizaciones',
      fr: 'Lister les organisations',
      it: 'Elencare le organizzazioni',
      'pt-br': 'Listar organizações',
    },
  }),
  'console:organization.read': wordsWith('company', {
    description: {
      de: 'Die Organisation und ihre Einstellungen ansehen.',
      en: 'Read the organization and its settings.',
      es: 'Consultar la organización y su configuración.',
      fr: 'Consulter l’organisation et ses paramètres.',
      it: 'Consultare l’organizzazione e le sue impostazioni.',
      'pt-br': 'Consultar a organização e suas configurações.',
    },
    title: {
      de: 'Organisation ansehen',
      en: 'View organization',
      es: 'Ver organización',
      fr: 'Voir l’organisation',
      it: 'Vedere l’organizzazione',
      'pt-br': 'Ver organização',
    },
  }),
  'console:organization.update': wordsWith('company', {
    description: {
      de: 'Die Organisation und ihre Einstellungen ändern.',
      en: 'Change the organization and its settings.',
      es: 'Cambiar la organización y su configuración.',
      fr: 'Modifier l’organisation et ses paramètres.',
      it: 'Modificare l’organizzazione e le sue impostazioni.',
      'pt-br': 'Alterar a organização e suas configurações.',
    },
    title: {
      de: 'Organisation bearbeiten',
      en: 'Edit organization',
      es: 'Editar organización',
      fr: 'Modifier l’organisation',
      it: 'Modificare l’organizzazione',
      'pt-br': 'Editar organização',
    },
  }),
  'console:profile.change_email': wordsWith(
    'company',
    OWN_ACCOUNT_COPY['profile.change_email'],
  ),
  'console:profile.change_password': wordsWith(
    'sign_in_password',
    wordsWith('company', {
      description: {
        de: 'Ein neues Passwort für das eigene Konto festlegen.',
        en: 'Set a new password for your own account.',
        es: 'Definir una nueva contraseña para tu propia cuenta.',
        fr: 'Définir un nouveau mot de passe pour son propre compte.',
        it: 'Impostare una nuova password per il proprio account.',
        'pt-br': 'Definir uma nova senha para a própria conta.',
      },
      title: {
        de: 'Passwort ändern',
        en: 'Change password',
        es: 'Cambiar contraseña',
        fr: 'Modifier le mot de passe',
        it: 'Modificare la password',
        'pt-br': 'Alterar senha',
      },
    }),
  ),
  'console:profile.change_phone': wordsWith(
    'company',
    OWN_ACCOUNT_COPY['profile.change_phone'],
  ),
  'console:profile.confirm_email': wordsWith(
    'company',
    OWN_ACCOUNT_COPY['profile.confirm_email'],
  ),
  'console:profile.confirm_email_change': wordsWith(
    'company',
    OWN_ACCOUNT_COPY['profile.confirm_email_change'],
  ),
  'console:profile.confirm_phone_change': wordsWith(
    'company',
    OWN_ACCOUNT_COPY['profile.confirm_phone_change'],
  ),
  'console:profile.delete_account': wordsWith(
    'company',
    OWN_ACCOUNT_COPY['profile.delete_account'],
  ),
  'console:profile.read': wordsWith('company', {
    description: {
      de: 'Das eigene Profil ansehen.',
      en: 'Read your own profile.',
      es: 'Consultar tu propio perfil.',
      fr: 'Consulter son propre profil.',
      it: 'Consultare il proprio profilo.',
      'pt-br': 'Consultar o próprio perfil.',
    },
    title: {
      de: 'Profil ansehen',
      en: 'View profile',
      es: 'Ver perfil',
      fr: 'Voir le profil',
      it: 'Vedere il profilo',
      'pt-br': 'Ver perfil',
    },
  }),
  'console:profile.unlink_social_identity': wordsWith(
    'company',
    OWN_ACCOUNT_COPY['profile.unlink_social_identity'],
  ),
  'console:profile.update': wordsWith('company', {
    description: {
      de: 'Das eigene Profil ändern.',
      en: 'Change your own profile.',
      es: 'Cambiar tu propio perfil.',
      fr: 'Modifier son propre profil.',
      it: 'Modificare il proprio profilo.',
      'pt-br': 'Alterar o próprio perfil.',
    },
    title: {
      de: 'Profil bearbeiten',
      en: 'Edit profile',
      es: 'Editar perfil',
      fr: 'Modifier le profil',
      it: 'Modificare il profilo',
      'pt-br': 'Editar perfil',
    },
  }),
  'console:profile.verify_email': wordsWith(
    'company',
    OWN_ACCOUNT_COPY['profile.verify_email'],
  ),
  'console:role.create': wordsWith('company', {
    description: {
      de: 'Eine Rolle der Organisation erstellen.',
      en: 'Create a role of the organization.',
      es: 'Crear un rol de la organización.',
      fr: 'Créer un rôle de l’organisation.',
      it: 'Creare un ruolo dell’organizzazione.',
      'pt-br': 'Criar um papel da organização.',
    },
    title: {
      de: 'Rollen erstellen',
      en: 'Create roles',
      es: 'Crear roles',
      fr: 'Créer des rôles',
      it: 'Creare ruoli',
      'pt-br': 'Criar papéis',
    },
  }),
  'console:role.delete': wordsWith('company', {
    description: {
      de: 'Eine Rolle der Organisation löschen.',
      en: 'Delete a role of the organization.',
      es: 'Eliminar un rol de la organización.',
      fr: 'Supprimer un rôle de l’organisation.',
      it: 'Eliminare un ruolo dell’organizzazione.',
      'pt-br': 'Excluir um papel da organização.',
    },
    title: {
      de: 'Rollen löschen',
      en: 'Delete roles',
      es: 'Eliminar roles',
      fr: 'Supprimer des rôles',
      it: 'Eliminare ruoli',
      'pt-br': 'Excluir papéis',
    },
  }),
  'console:role.read': wordsWith('company', {
    description: {
      de: 'Die Rollen der Organisation ansehen.',
      en: 'Read the roles of the organization.',
      es: 'Consultar los roles de la organización.',
      fr: 'Consulter les rôles de l’organisation.',
      it: 'Consultare i ruoli dell’organizzazione.',
      'pt-br': 'Consultar os papéis da organização.',
    },
    title: {
      de: 'Rollen ansehen',
      en: 'View roles',
      es: 'Ver roles',
      fr: 'Voir les rôles',
      it: 'Vedere i ruoli',
      'pt-br': 'Ver papéis',
    },
  }),
  'console:role.update': wordsWith('company', {
    description: {
      de: 'Den Namen und die Berechtigungen einer Rolle ändern.',
      en: 'Change the name and the permissions of a role.',
      es: 'Cambiar el nombre y los permisos de un rol.',
      fr: 'Modifier le nom et les autorisations d’un rôle.',
      it: 'Modificare il nome e i permessi di un ruolo.',
      'pt-br': 'Alterar o nome e as permissões de um papel.',
    },
    title: {
      de: 'Rollen bearbeiten',
      en: 'Edit roles',
      es: 'Editar roles',
      fr: 'Modifier des rôles',
      it: 'Modificare ruoli',
      'pt-br': 'Editar papéis',
    },
  }),
  'console:session.read': wordsWith('company', {
    description: {
      de: 'Ansehen, wo das eigene Konto angemeldet ist.',
      en: 'Read where your own account is signed in.',
      es: 'Consultar dónde está abierta tu propia cuenta.',
      fr: 'Consulter où son propre compte est connecté.',
      it: 'Consultare dove il proprio account è connesso.',
      'pt-br': 'Consultar onde a própria conta está aberta.',
    },
    title: {
      de: 'Sitzungen ansehen',
      en: 'View sessions',
      es: 'Ver sesiones',
      fr: 'Voir les sessions',
      it: 'Vedere le sessioni',
      'pt-br': 'Ver sessões',
    },
  }),
  'console:session.revoke': wordsWith('company', {
    description: {
      de: 'Ein eigenes Gerät abmelden.',
      en: 'Sign one of your own devices out.',
      es: 'Cerrar la sesión de uno de tus dispositivos.',
      fr: 'Déconnecter un de ses propres appareils.',
      it: 'Disconnettere uno dei propri dispositivi.',
      'pt-br': 'Encerrar a sessão de um dos próprios aparelhos.',
    },
    title: {
      de: 'Gerät abmelden',
      en: 'Sign a device out',
      es: 'Cerrar una sesión',
      fr: 'Déconnecter un appareil',
      it: 'Disconnettere un dispositivo',
      'pt-br': 'Encerrar uma sessão',
    },
  }),
  'console:session.revoke_others': wordsWith('company', {
    description: {
      de: 'Alle anderen eigenen Geräte abmelden.',
      en: 'Sign every other device of yours out.',
      es: 'Cerrar la sesión de todos tus otros dispositivos.',
      fr: 'Déconnecter tous ses autres appareils.',
      it: 'Disconnettere tutti gli altri propri dispositivi.',
      'pt-br': 'Encerrar a sessão de todos os outros próprios aparelhos.',
    },
    title: {
      de: 'Andere Geräte abmelden',
      en: 'Sign other devices out',
      es: 'Cerrar las otras sesiones',
      fr: 'Déconnecter les autres appareils',
      it: 'Disconnettere gli altri dispositivi',
      'pt-br': 'Encerrar as outras sessões',
    },
  }),
  'console:session.switch': wordsWith('company', {
    description: {
      de: 'Für eine andere eigene Organisation handeln.',
      en: 'Act for another organization of yours.',
      es: 'Actuar en otra de tus organizaciones.',
      fr: 'Agir pour une autre de ses organisations.',
      it: 'Agire per un’altra delle proprie organizzazioni.',
      'pt-br': 'Atuar em outra das suas organizações.',
    },
    title: {
      de: 'Organisation wechseln',
      en: 'Switch organization',
      es: 'Cambiar de organización',
      fr: 'Changer d’organisation',
      it: 'Cambiare organizzazione',
      'pt-br': 'Trocar de organização',
    },
  }),
  'console:session.switch_workspace': wordsWith('workspaces', {
    description: {
      de: 'In einem anderen Arbeitsbereich dieser Organisation oder in der ganzen Organisation handeln.',
      en: 'Act in another workspace of this organization, or across all of it.',
      es: 'Actuar en otro espacio de trabajo de esta organización o en toda ella.',
      fr: 'Agir dans un autre espace de travail de cette organisation ou dans toute l’organisation.',
      it: 'Agire in un altro spazio di lavoro di questa organizzazione o in tutta l’organizzazione.',
      'pt-br':
        'Atuar em outro espaço de trabalho desta organização ou nela inteira.',
    },
    title: {
      de: 'Arbeitsbereich wechseln',
      en: 'Switch workspace',
      es: 'Cambiar de espacio de trabajo',
      fr: 'Changer d’espace de travail',
      it: 'Cambiare spazio di lavoro',
      'pt-br': 'Trocar de espaço de trabalho',
    },
  }),
  'console:workspace.create': wordsWith('workspaces', {
    description: {
      de: 'Einen Arbeitsbereich in der Organisation erstellen.',
      en: 'Create a workspace inside the organization.',
      es: 'Crear un espacio de trabajo dentro de la organización.',
      fr: 'Créer un espace de travail dans l’organisation.',
      it: 'Creare uno spazio di lavoro nell’organizzazione.',
      'pt-br': 'Criar um espaço de trabalho dentro da organização.',
    },
    title: {
      de: 'Arbeitsbereiche erstellen',
      en: 'Create workspaces',
      es: 'Crear espacios de trabajo',
      fr: 'Créer des espaces de travail',
      it: 'Creare spazi di lavoro',
      'pt-br': 'Criar espaços de trabalho',
    },
  }),
  'console:workspace.delete': wordsWith('workspaces', {
    description: {
      de: 'Einen Arbeitsbereich der Organisation löschen.',
      en: 'Delete a workspace of the organization.',
      es: 'Eliminar un espacio de trabajo de la organización.',
      fr: 'Supprimer un espace de travail de l’organisation.',
      it: 'Eliminare uno spazio di lavoro dell’organizzazione.',
      'pt-br': 'Excluir um espaço de trabalho da organização.',
    },
    title: {
      de: 'Arbeitsbereiche löschen',
      en: 'Delete workspaces',
      es: 'Eliminar espacios de trabajo',
      fr: 'Supprimer des espaces de travail',
      it: 'Eliminare spazi di lavoro',
      'pt-br': 'Excluir espaços de trabalho',
    },
  }),
  'console:workspace.read': wordsWith('workspaces', {
    description: {
      de: 'Die Arbeitsbereiche der Organisation ansehen.',
      en: 'Read the workspaces of the organization.',
      es: 'Consultar los espacios de trabajo de la organización.',
      fr: 'Consulter les espaces de travail de l’organisation.',
      it: 'Consultare gli spazi di lavoro dell’organizzazione.',
      'pt-br': 'Consultar os espaços de trabalho da organização.',
    },
    title: {
      de: 'Arbeitsbereiche ansehen',
      en: 'View workspaces',
      es: 'Ver espacios de trabajo',
      fr: 'Voir les espaces de travail',
      it: 'Vedere gli spazi di lavoro',
      'pt-br': 'Ver espaços de trabalho',
    },
  }),
  'console:workspace.update': wordsWith('workspaces', {
    description: {
      de: 'Einen Arbeitsbereich der Organisation umbenennen.',
      en: 'Rename a workspace of the organization.',
      es: 'Renombrar un espacio de trabajo de la organización.',
      fr: 'Renommer un espace de travail de l’organisation.',
      it: 'Rinominare uno spazio di lavoro dell’organizzazione.',
      'pt-br': 'Renomear um espaço de trabalho da organização.',
    },
    title: {
      de: 'Arbeitsbereiche umbenennen',
      en: 'Rename workspaces',
      es: 'Renombrar espacios de trabajo',
      fr: 'Renommer des espaces de travail',
      it: 'Rinominare spazi di lavoro',
      'pt-br': 'Renomear espaços de trabalho',
    },
  }),
  'customer:notification_preference.read': wordsWithout(
    'company',
    OWN_ACCOUNT_COPY['notification_preference.read'],
  ),
  'customer:notification_preference.update': wordsWithout(
    'company',
    OWN_ACCOUNT_COPY['notification_preference.update'],
  ),
  'customer:notification.mark_all_read': wordsWithout(
    'company',
    OWN_ACCOUNT_COPY['notification.mark_all_read'],
  ),
  'customer:notification.mark_read': wordsWithout(
    'company',
    OWN_ACCOUNT_COPY['notification.mark_read'],
  ),
  'customer:notification.mark_unread': wordsWithout(
    'company',
    OWN_ACCOUNT_COPY['notification.mark_unread'],
  ),
  'customer:notification.read': wordsWithout(
    'company',
    OWN_ACCOUNT_COPY['notification.read'],
  ),
  'customer:profile.change_email': wordsWithout(
    'company',
    OWN_ACCOUNT_COPY['profile.change_email'],
  ),
  'customer:profile.change_password': wordsWithout(
    'company',
    OWN_ACCOUNT_COPY['profile.change_password'],
  ),
  'customer:profile.change_phone': wordsWithout(
    'company',
    OWN_ACCOUNT_COPY['profile.change_phone'],
  ),
  'customer:profile.confirm_email': wordsWithout(
    'company',
    OWN_ACCOUNT_COPY['profile.confirm_email'],
  ),
  'customer:profile.confirm_email_change': wordsWithout(
    'company',
    OWN_ACCOUNT_COPY['profile.confirm_email_change'],
  ),
  'customer:profile.confirm_phone_change': wordsWithout(
    'company',
    OWN_ACCOUNT_COPY['profile.confirm_phone_change'],
  ),
  'customer:profile.delete_account': wordsWithout(
    'company',
    OWN_ACCOUNT_COPY['profile.delete_account'],
  ),
  'customer:profile.read': wordsWithout(
    'company',
    OWN_ACCOUNT_COPY['profile.read'],
  ),
  'customer:profile.unlink_social_identity': wordsWithout(
    'company',
    OWN_ACCOUNT_COPY['profile.unlink_social_identity'],
  ),
  'customer:profile.update': wordsWithout(
    'company',
    OWN_ACCOUNT_COPY['profile.update'],
  ),
  'customer:profile.verify_email': wordsWithout(
    'company',
    OWN_ACCOUNT_COPY['profile.verify_email'],
  ),
  'customer:session.read': wordsWithout(
    'company',
    OWN_ACCOUNT_COPY['session.read'],
  ),
  'customer:session.revoke': wordsWithout(
    'company',
    OWN_ACCOUNT_COPY['session.revoke'],
  ),
  'customer:session.revoke_others': wordsWithout(
    'company',
    OWN_ACCOUNT_COPY['session.revoke_others'],
  ),
} as const satisfies Record<
  string,
  {
    description: Copy
    title: Copy
  }
>

/** The keys of the permissions the product ships, each with its words in every locale. */
const SHIPPED_PERMISSION_KEYS = shippedPermissionKeysOf()

/** The ones a project with these features ships; every one, when none are given. */
export function shippedPermissionKeysOf(
  features?: Features,
): (keyof typeof SHIPPED_PERMISSIONS_COPY)[] {
  return Object.keys(
    copyFor(SHIPPED_PERMISSIONS_COPY, features),
  ) as (keyof typeof SHIPPED_PERMISSIONS_COPY)[]
}

/** `SHIPPED_PERMISSIONS_COPY` as the catalogue holds it: audience, resource, action. */
function shippedPermissionsTree(): CopyTree {
  const tree: Record<string, Record<string, Record<string, CopyTree>>> = {}

  for (const key of SHIPPED_PERMISSION_KEYS) {
    const [audience = '', grant = ''] = key.split(':')
    const [resource = '', action = ''] = grant.split('.')
    const resources = tree[audience] ?? {}
    const actions = resources[resource] ?? {}

    actions[action] = SHIPPED_PERMISSIONS_COPY[key]
    resources[resource] = actions
    tree[audience] = resources
  }

  return tree
}

/**
 * The scopes the role editor groups the permissions under (`PERMISSION_GROUPS`
 * of `domains/iam`), by the `group` each permission carries.
 */
export const PERMISSION_GROUPS_COPY = {
  audit: wordsWith('audit', {
    de: 'Verlauf',
    en: 'History',
    es: 'Historial',
    fr: 'Historique',
    it: 'Cronologia',
    'pt-br': 'Histórico',
  }),
  member: {
    de: 'Mitglieder und Einladungen',
    en: 'Members and invitations',
    es: 'Miembros e invitaciones',
    fr: 'Membres et invitations',
    it: 'Membri e inviti',
    'pt-br': 'Membros e convites',
  },
  organization: wordsWith('company', {
    de: 'Organisation',
    en: 'Organization',
    es: 'Organización',
    fr: 'Organisation',
    it: 'Organizzazione',
    'pt-br': 'Organização',
  }),
  profile: {
    de: 'Profil',
    en: 'Profile',
    es: 'Perfil',
    fr: 'Profil',
    it: 'Profilo',
    'pt-br': 'Perfil',
  },
  role: {
    de: 'Rollen',
    en: 'Roles',
    es: 'Roles',
    fr: 'Rôles',
    it: 'Ruoli',
    'pt-br': 'Papéis',
  },
  user: {
    de: 'Personen',
    en: 'People',
    es: 'Personas',
    fr: 'Personnes',
    it: 'Persone',
    'pt-br': 'Pessoas',
  },
  workspace: wordsWith('workspaces', {
    de: 'Arbeitsbereiche',
    en: 'Workspaces',
    es: 'Espacios de trabajo',
    fr: 'Espaces de travail',
    it: 'Spazi di lavoro',
    'pt-br': 'Espaços de trabalho',
  }),
} as const satisfies Record<string, Copy>

/** The permission picker of a role's form, and a role's permissions read back. */
const PERMISSIONS_COPY: CopyTree = {
  denied: {
    de: 'Ihre Rolle umfasst „{permission}“ nicht',
    en: 'Your role does not include “{permission}”',
    es: 'Tu rol no incluye «{permission}»',
    fr: 'Votre rôle ne comprend pas « {permission} »',
    it: 'Il tuo ruolo non include «{permission}»',
    'pt-br': 'O seu papel não inclui “{permission}”',
  },
  everySelected: {
    de: 'Alle Berechtigungen sind bereits ausgewählt.',
    en: 'Every permission is already ticked.',
    es: 'Todos los permisos ya están marcados.',
    fr: 'Toutes les autorisations sont déjà cochées.',
    it: 'Tutti i permessi sono già selezionati.',
    'pt-br': 'Todas as permissões já estão marcadas.',
  },
  groupSelected: {
    de: '{selected} von {total}',
    en: '{selected} of {total}',
    es: '{selected} de {total}',
    fr: '{selected} sur {total}',
    it: '{selected} di {total}',
    'pt-br': '{selected} de {total}',
  },
  groups: PERMISSION_GROUPS_COPY,
  none: {
    de: 'Diese Rolle gibt noch keine Berechtigung.',
    en: 'This role grants no permission yet.',
    es: 'Este rol aún no concede ningún permiso.',
    fr: 'Ce rôle n’accorde encore aucune autorisation.',
    it: 'Questo ruolo non concede ancora alcun permesso.',
    'pt-br': 'Este papel ainda não concede nenhuma permissão.',
  },
  nothingToReset: {
    de: 'An den Berechtigungen wurde noch nichts geändert.',
    en: 'Nothing changed in the permissions yet.',
    es: 'Todavía no cambió nada en los permisos.',
    fr: 'Rien n’a encore changé dans les autorisations.',
    it: 'Nei permessi non è ancora cambiato nulla.',
    'pt-br': 'Nada mudou nas permissões ainda.',
  },
  reset: {
    de: 'Zurücksetzen',
    en: 'Reset',
    es: 'Restablecer',
    fr: 'Réinitialiser',
    it: 'Ripristina',
    'pt-br': 'Resetar',
  },
  selectAll: {
    de: 'Alle auswählen',
    en: 'Select all',
    es: 'Seleccionar todos',
    fr: 'Tout sélectionner',
    it: 'Seleziona tutti',
    'pt-br': 'Selecionar todos',
  },
}

/** Who a role serves, where it belongs to the person: the product's customers, or its team. */
const AUDIENCES: CopyTree = {
  customer: {
    de: 'Kunden',
    en: 'Customers',
    es: 'Clientes',
    fr: 'Clients',
    it: 'Clienti',
    'pt-br': 'Clientes',
  },
  platform: {
    de: 'Team',
    en: 'Team',
    es: 'Equipo',
    fr: 'Équipe',
    it: 'Team',
    'pt-br': 'Equipe',
  },
}

const DESCRIPTION_IN_EVERY_LANGUAGE = wordsWith('content_inputs', {
  de: 'Füllen Sie jede Sprache aus oder lassen Sie alle leer.',
  en: 'Fill it in for every language, or leave them all blank.',
  es: 'Rellénalo en todos los idiomas o déjalos todos en blanco.',
  fr: 'Remplissez toutes les langues ou laissez-les toutes vides.',
  it: 'Compila tutte le lingue oppure lasciale tutte vuote.',
  'pt-br': 'Preencha em todos os idiomas ou deixe todos em branco.',
})

const ROLE_LANGUAGES = wordsWith('content_inputs', {
  de: 'Sprachen',
  en: 'Languages',
  es: 'Idiomas',
  fr: 'Langues',
  it: 'Lingue',
  'pt-br': 'Idiomas',
})

/** The organization's roles: the list, a role's form, deleting one. */
const ROLES_COPY: CopyTree = {
  audienceLabel: wordsWithout('company', {
    de: 'Für wen',
    en: 'Who it is for',
    es: 'Para quién',
    fr: 'Pour qui',
    it: 'Per chi',
    'pt-br': 'Para quem',
  }),
  audiences: wordsWithout('company', AUDIENCES),
  builtIn: wordsWith('company', {
    de: 'Integriert',
    en: 'Built-in',
    es: 'Del producto',
    fr: 'Intégré',
    it: 'Integrato',
    'pt-br': 'Do produto',
  }),
  cancel: CANCEL,
  create: {
    de: 'Rolle erstellen',
    en: 'Create role',
    es: 'Crear rol',
    fr: 'Créer le rôle',
    it: 'Crea ruolo',
    'pt-br': 'Criar papel',
  },
  custom: wordsWith('company', {
    de: 'Benutzerdefiniert',
    en: 'Custom',
    es: 'Propio',
    fr: 'Personnalisé',
    it: 'Personalizzato',
    'pt-br': 'Próprio',
  }),
  delete: DELETE,
  deleteDescription: {
    de: 'Niemand hat sie und keine Einladung bietet sie an. Sonst ändert sich also nichts.',
    en: 'Nobody holds it and no invitation offers it, so nothing else changes.',
    es: 'Nadie lo tiene y ninguna invitación lo ofrece, así que nada más cambia.',
    fr: 'Personne ne l’a et aucune invitation ne le propose : rien d’autre ne change.',
    it: 'Nessuno lo ha e nessun invito lo offre, quindi non cambia altro.',
    'pt-br': 'Ninguém o tem e nenhum convite o oferece, então nada mais muda.',
  },
  deleted: {
    de: 'Die Rolle {name} wurde gelöscht',
    en: 'The role {name} was deleted',
    es: 'El rol {name} se eliminó',
    fr: 'Le rôle {name} a été supprimé',
    it: 'Il ruolo {name} è stato eliminato',
    'pt-br': 'O papel {name} foi excluído',
  },
  deleteTitle: {
    de: 'Rolle {name} löschen?',
    en: 'Delete the role {name}?',
    es: '¿Eliminar el rol {name}?',
    fr: 'Supprimer le rôle {name} ?',
    it: 'Eliminare il ruolo {name}?',
    'pt-br': 'Excluir o papel {name}?',
  },
  description: {
    de: 'Was jede Rolle darf. Einige bringt das Produkt mit, die übrigen sind Ihre eigenen.',
    en: 'What each role may do. The product ships some; the rest are yours.',
    es: 'Lo que puede hacer cada rol. El producto trae algunos; el resto son tuyos.',
    fr: 'Ce que chaque rôle peut faire. Le produit en fournit certains, les autres sont les vôtres.',
    it: 'Cosa può fare ogni ruolo. Alcuni li fornisce il prodotto, gli altri sono tuoi.',
    'pt-br':
      'O que cada papel pode fazer. O produto traz alguns; os demais são seus.',
  },
  descriptionHint: {
    de: 'Optional, bis zu 280 Zeichen: Das hilft allen, die eine Rolle für jemanden auswählen.',
    en: 'Optional, up to 280 characters: it helps whoever picks a role for someone.',
    es: 'Opcional, hasta 280 caracteres: ayuda a quien elige un rol para alguien.',
    fr: 'Facultatif, jusqu’à 280 caractères : cela aide à choisir un rôle pour quelqu’un.',
    it: 'Facoltativo, fino a 280 caratteri: aiuta chi sceglie un ruolo per qualcuno.',
    'pt-br':
      'Opcional, até 280 caracteres: ajuda quem escolhe um papel para alguém.',
  },
  descriptionInEveryLanguage: DESCRIPTION_IN_EVERY_LANGUAGE,
  descriptionLabel: {
    de: 'Wofür sie gedacht ist',
    en: 'What it is for',
    es: 'Para qué sirve',
    fr: 'À quoi il sert',
    it: 'A cosa serve',
    'pt-br': 'Para que serve',
  },
  descriptionPlaceholder: {
    de: 'z. B. Betreut Kunden und sieht die Buchungen ein.',
    en: 'e.g. Answers customers and reads the bookings.',
    es: 'p. ej. Atiende a los clientes y consulta las reservas.',
    fr: 'Ex. : Répond aux clients et consulte les réservations.',
    it: 'Es.: Risponde ai clienti e consulta le prenotazioni.',
    'pt-br': 'Ex.: Atende os clientes e consulta as reservas.',
  },
  descriptionTooLong: {
    de: 'Verwenden Sie weniger als 280 Zeichen.',
    en: 'Keep it under 280 characters.',
    es: 'Mantenlo por debajo de 280 caracteres.',
    fr: 'Utilisez moins de 280 caractères.',
    it: 'Usa meno di 280 caratteri.',
    'pt-br': 'Use menos de 280 caracteres.',
  },
  detailDescription: wordsWith(
    'company',
    {
      de: 'Was ein Mitglied mit dieser Rolle hier tun darf.',
      en: 'What a member holding this role may do here.',
      es: 'Lo que puede hacer aquí un miembro con este rol.',
      fr: 'Ce qu’un membre ayant ce rôle peut faire ici.',
      it: 'Cosa può fare qui un membro con questo ruolo.',
      'pt-br': 'O que um membro com este papel pode fazer aqui.',
    },
    {
      de: 'Was eine Person mit dieser Rolle tun darf.',
      en: 'What a person holding this role may do.',
      es: 'Lo que puede hacer una persona con este rol.',
      fr: 'Ce qu’une personne ayant ce rôle peut faire.',
      it: 'Cosa può fare una persona con questo ruolo.',
      'pt-br': 'O que uma pessoa com este papel pode fazer.',
    },
  ),
  detailTitle: {
    de: 'Rolle',
    en: 'Role',
    es: 'Rol',
    fr: 'Rôle',
    it: 'Ruolo',
    'pt-br': 'Papel',
  },
  edit: {
    de: 'Bearbeiten',
    en: 'Edit',
    es: 'Editar',
    fr: 'Modifier',
    it: 'Modifica',
    'pt-br': 'Editar',
  },
  editTitle: {
    de: 'Rolle bearbeiten',
    en: 'Edit role',
    es: 'Editar rol',
    fr: 'Modifier le rôle',
    it: 'Modifica ruolo',
    'pt-br': 'Editar papel',
  },
  filterLabel: {
    de: 'Rolle',
    en: 'Role',
    es: 'Rol',
    fr: 'Rôle',
    it: 'Ruolo',
    'pt-br': 'Papel',
  },
  kindLabel: wordsWith('company', {
    de: 'Art',
    en: 'Kind',
    es: 'Tipo',
    fr: 'Type',
    it: 'Tipo',
    'pt-br': 'Tipo',
  }),
  languages: ROLE_LANGUAGES,
  name: NAME,
  nameHint: wordsWith(
    'company',
    {
      de: 'Bis zu 80 Zeichen, ohne den Namen einer anderen Rolle der Organisation zu wiederholen.',
      en: 'Up to 80 characters, and no other role of the organization with the same name.',
      es: 'Hasta 80 caracteres, y ningún otro rol de la organización con el mismo nombre.',
      fr: 'Jusqu’à 80 caractères, sans reprendre le nom d’un autre rôle de l’organisation.',
      it: 'Fino a 80 caratteri, senza ripetere il nome di un altro ruolo dell’organizzazione.',
      'pt-br':
        'Até 80 caracteres, sem repetir o nome de outro papel da organização.',
    },
    {
      de: 'Bis zu 80 Zeichen, ohne den Namen einer anderen Rolle zu wiederholen.',
      en: 'Up to 80 characters, and no other role with the same name.',
      es: 'Hasta 80 caracteres, y ningún otro rol con el mismo nombre.',
      fr: 'Jusqu’à 80 caractères, sans reprendre le nom d’un autre rôle.',
      it: 'Fino a 80 caratteri, senza ripetere il nome di un altro ruolo.',
      'pt-br': 'Até 80 caracteres, sem repetir o nome de outro papel.',
    },
  ),
  namePlaceholder: {
    de: 'z. B. Kundenservice',
    en: 'e.g. Support',
    es: 'p. ej. Soporte',
    fr: 'Ex. : Service client',
    it: 'Es.: Assistenza',
    'pt-br': 'Ex.: Atendimento',
  },
  nameRequired: NAME_REQUIRED,
  nameTooltip: wordsWithout('content_inputs', ROLE_TOOLTIP),
  new: {
    de: 'Neue Rolle',
    en: 'New role',
    es: 'Nuevo rol',
    fr: 'Nouveau rôle',
    it: 'Nuovo ruolo',
    'pt-br': 'Novo papel',
  },
  newTitle: {
    de: 'Neue Rolle',
    en: 'New role',
    es: 'Nuevo rol',
    fr: 'Nouveau rôle',
    it: 'Nuovo ruolo',
    'pt-br': 'Novo papel',
  },
  notSaved: {
    de: 'Die Rolle wurde nicht gespeichert',
    en: 'The role was not saved',
    es: 'El rol no se guardó',
    fr: 'Le rôle n’a pas été enregistré',
    it: 'Il ruolo non è stato salvato',
    'pt-br': 'O papel não foi salvo',
  },
  permissionCount: {
    de: '{count, plural, =0 {Keine Berechtigung} one {# Berechtigung} other {# Berechtigungen}}',
    en: '{count, plural, =0 {No permission} one {# permission} other {# permissions}}',
    es: '{count, plural, =0 {Ningún permiso} one {# permiso} other {# permisos}}',
    fr: '{count, plural, =0 {Aucune autorisation} one {# autorisation} other {# autorisations}}',
    it: '{count, plural, =0 {Nessun permesso} one {# permesso} other {# permessi}}',
    'pt-br':
      '{count, plural, =0 {Nenhuma permissão} one {# permissão} other {# permissões}}',
  },
  permissions: {
    de: 'Berechtigungen',
    en: 'Permissions',
    es: 'Permisos',
    fr: 'Autorisations',
    it: 'Permessi',
    'pt-br': 'Permissões',
  },
  permissionsHint: {
    de: 'Was ein Mitglied mit dieser Rolle hier tun darf.',
    en: 'What a member holding this role may do here.',
    es: 'Lo que puede hacer aquí un miembro con este rol.',
    fr: 'Ce qu’un membre ayant ce rôle peut faire ici.',
    it: 'Cosa può fare qui un membro con questo ruolo.',
    'pt-br': 'O que um membro com este papel pode fazer aqui.',
  },
  permissionsTooltip: wordsWith(
    'company',
    {
      de: 'Jede Berechtigung schaltet eine Aktion in der Konsole frei. Ein Mitglied mit dieser Rolle erhält mit der nächsten Anfrage genau die ausgewählten.',
      en: 'Each permission opens one action in the console. A member holding the role gets exactly the ones ticked, on their next request.',
      es: 'Cada permiso abre una acción en la consola. Un miembro con el rol recibe exactamente los marcados, en su próxima solicitud.',
      fr: 'Chaque autorisation ouvre une action dans la console. Un membre ayant ce rôle reçoit exactement celles cochées, dès sa prochaine requête.',
      it: 'Ogni permesso apre un’azione nella console. Un membro con questo ruolo riceve esattamente quelli selezionati, alla prossima richiesta.',
      'pt-br':
        'Cada permissão libera uma ação no console. Quem tem o papel recebe exatamente as marcadas, na próxima requisição.',
    },
    {
      de: 'Jede Berechtigung schaltet eine Aktion im Backoffice frei. Ein Mitglied mit dieser Rolle erhält mit der nächsten Anfrage genau die ausgewählten.',
      en: 'Each permission opens one action in the backoffice. A member holding the role gets exactly the ones ticked, on their next request.',
      es: 'Cada permiso abre una acción en el backoffice. Un miembro con el rol recibe exactamente los marcados, en su próxima solicitud.',
      fr: 'Chaque autorisation ouvre une action dans le backoffice. Un membre ayant ce rôle reçoit exactement celles cochées, dès sa prochaine requête.',
      it: 'Ogni permesso apre un’azione nel backoffice. Un membro con questo ruolo riceve esattamente quelli selezionati, alla prossima richiesta.',
      'pt-br':
        'Cada permissão libera uma ação no backoffice. Quem tem o papel recebe exatamente as marcadas, na próxima requisição.',
    },
  ),
  save: SAVE,
  saved: {
    de: 'Die Rolle {name} wurde gespeichert',
    en: 'The role {name} was saved',
    es: 'El rol {name} se guardó',
    fr: 'Le rôle {name} a été enregistré',
    it: 'Il ruolo {name} è stato salvato',
    'pt-br': 'O papel {name} foi salvo',
  },
  search: {
    de: 'Rollen suchen',
    en: 'Search roles',
    es: 'Buscar roles',
    fr: 'Rechercher des rôles',
    it: 'Cerca ruoli',
    'pt-br': 'Pesquisar papéis',
  },
  searchPlaceholder: {
    de: 'Nach Name suchen',
    en: 'Search by name',
    es: 'Buscar por nombre',
    fr: 'Rechercher par nom',
    it: 'Cerca per nome',
    'pt-br': 'Pesquise por nome',
  },
  sheetDescription: {
    de: 'Mitglieder mit dieser Rolle erhalten die Änderung mit ihrer nächsten Anfrage.',
    en: 'Members holding it get the change on their next request.',
    es: 'Los miembros que lo tienen reciben el cambio en su próxima solicitud.',
    fr: 'Les membres ayant ce rôle reçoivent le changement dès leur prochaine requête.',
    it: 'I membri con questo ruolo ricevono la modifica alla prossima richiesta.',
    'pt-br': 'Quem tem este papel recebe a mudança na próxima requisição.',
  },
  title: {
    de: 'Rollen',
    en: 'Roles',
    es: 'Roles',
    fr: 'Rôles',
    it: 'Ruoli',
    'pt-br': 'Papéis',
  },
}

/** The organization's workspaces: the list, naming one, deleting one. */
const WORKSPACES_COPY: CopyTree = wordsWith('workspaces', {
  cancel: CANCEL,
  create: {
    de: 'Arbeitsbereich erstellen',
    en: 'Create workspace',
    es: 'Crear espacio',
    fr: 'Créer l’espace de travail',
    it: 'Crea spazio di lavoro',
    'pt-br': 'Criar espaço',
  },
  default: {
    de: 'Standard',
    en: 'Default',
    es: 'Predeterminado',
    fr: 'Par défaut',
    it: 'Predefinito',
    'pt-br': 'Padrão',
  },
  delete: DELETE,
  deleteDescription: {
    de: 'Die Mitglieder verlieren den Zugriff darauf und die offenen Einladungen werden zurückgezogen.',
    en: 'Its members lose their access to it and its pending invitations are withdrawn.',
    es: 'Sus miembros pierden el acceso y se retiran sus invitaciones pendientes.',
    fr: 'Ses membres perdent leur accès et ses invitations en attente sont annulées.',
    it: 'I membri perdono l’accesso e gli inviti in sospeso vengono revocati.',
    'pt-br':
      'Os membros perdem o acesso a ele e os convites pendentes são cancelados.',
  },
  deleted: {
    de: 'Der Arbeitsbereich {name} wurde gelöscht',
    en: 'The workspace {name} was deleted',
    es: 'El espacio {name} se eliminó',
    fr: 'L’espace de travail {name} a été supprimé',
    it: 'Lo spazio di lavoro {name} è stato eliminato',
    'pt-br': 'O espaço {name} foi excluído',
  },
  deleteTitle: {
    de: 'Arbeitsbereich {name} löschen?',
    en: 'Delete the workspace {name}?',
    es: '¿Eliminar el espacio {name}?',
    fr: 'Supprimer l’espace de travail {name} ?',
    it: 'Eliminare lo spazio di lavoro {name}?',
    'pt-br': 'Excluir o espaço {name}?',
  },
  description: {
    de: 'Die Teile der Organisation, auf die ein Mitglied Zugriff erhalten kann.',
    en: 'The parts of the organization a member can be given access to.',
    es: 'Las partes de la organización a las que se puede dar acceso.',
    fr: 'Les parties de l’organisation auxquelles un membre peut avoir accès.',
    it: 'Le parti dell’organizzazione a cui un membro può avere accesso.',
    'pt-br': 'As partes da organização às quais um membro pode ter acesso.',
  },
  kinds: {
    invitation: {
      de: '{count, plural, one {offene Einladung} other {offene Einladungen}}',
      en: '{count, plural, one {pending invitation} other {pending invitations}}',
      es: '{count, plural, one {invitación pendiente} other {invitaciones pendientes}}',
      fr: '{count, plural, one {invitation en attente} other {invitations en attente}}',
      it: '{count, plural, one {invito in sospeso} other {inviti in sospeso}}',
      'pt-br':
        '{count, plural, one {convite pendente} other {convites pendentes}}',
    },
    membership: {
      de: '{count, plural, one {Mitglied verliert den Zugriff} other {Mitglieder verlieren den Zugriff}}',
      en: '{count, plural, one {member loses access} other {members lose access}}',
      es: '{count, plural, one {miembro pierde el acceso} other {miembros pierden el acceso}}',
      fr: '{count, plural, one {membre perd l’accès} other {membres perdent l’accès}}',
      it: '{count, plural, one {membro perde l’accesso} other {membri perdono l’accesso}}',
      'pt-br':
        '{count, plural, one {membro perde o acesso} other {membros perdem o acesso}}',
    },
    other: OTHER_KIND,
  },
  name: NAME,
  nameHint: {
    de: 'Bis zu 120 Zeichen, ohne den Namen eines anderen Arbeitsbereichs zu wiederholen.',
    en: 'Up to 120 characters, and no other workspace with the same name.',
    es: 'Hasta 120 caracteres, y ningún otro espacio con el mismo nombre.',
    fr: 'Jusqu’à 120 caractères, sans reprendre le nom d’un autre espace de travail.',
    it: 'Fino a 120 caratteri, senza ripetere il nome di un altro spazio di lavoro.',
    'pt-br': 'Até 120 caracteres, sem repetir o nome de outro espaço.',
  },
  namePlaceholder: {
    de: 'z. B. Finanzen',
    en: 'e.g. Finance',
    es: 'p. ej. Finanzas',
    fr: 'Ex. : Finances',
    it: 'Es.: Finanza',
    'pt-br': 'Ex.: Financeiro',
  },
  nameRequired: NAME_REQUIRED,
  nameTooltip: WORKSPACE_TOOLTIP,
  new: {
    de: 'Neuer Arbeitsbereich',
    en: 'New workspace',
    es: 'Nuevo espacio',
    fr: 'Nouvel espace de travail',
    it: 'Nuovo spazio di lavoro',
    'pt-br': 'Novo espaço',
  },
  newDescription: {
    de: 'Mitglieder können Zugriff nur auf diesen erhalten.',
    en: 'Members can be given access to it alone.',
    es: 'Se puede dar acceso solo a él.',
    fr: 'Les membres peuvent avoir accès uniquement à celui-ci.',
    it: 'I membri possono avere accesso solo a questo.',
    'pt-br': 'É possível dar acesso apenas a ele.',
  },
  newTitle: {
    de: 'Neuer Arbeitsbereich',
    en: 'New workspace',
    es: 'Nuevo espacio de trabajo',
    fr: 'Nouvel espace de travail',
    it: 'Nuovo spazio di lavoro',
    'pt-br': 'Novo espaço de trabalho',
  },
  notSaved: {
    de: 'Der Arbeitsbereich wurde nicht gespeichert',
    en: 'The workspace was not saved',
    es: 'El espacio no se guardó',
    fr: 'L’espace de travail n’a pas été enregistré',
    it: 'Lo spazio di lavoro non è stato salvato',
    'pt-br': 'O espaço não foi salvo',
  },
  rename: {
    de: 'Umbenennen',
    en: 'Rename',
    es: 'Cambiar nombre',
    fr: 'Renommer',
    it: 'Rinomina',
    'pt-br': 'Renomear',
  },
  renameTitle: {
    de: 'Arbeitsbereich umbenennen',
    en: 'Rename the workspace',
    es: 'Cambiar el nombre del espacio',
    fr: 'Renommer l’espace de travail',
    it: 'Rinomina lo spazio di lavoro',
    'pt-br': 'Renomear o espaço',
  },
  saved: {
    de: 'Der Arbeitsbereich {name} wurde gespeichert',
    en: 'The workspace {name} was saved',
    es: 'El espacio {name} se guardó',
    fr: 'L’espace de travail {name} a été enregistré',
    it: 'Lo spazio di lavoro {name} è stato salvato',
    'pt-br': 'O espaço {name} foi salvo',
  },
  title: {
    de: 'Arbeitsbereiche',
    en: 'Workspaces',
    es: 'Espacios de trabajo',
    fr: 'Espaces de travail',
    it: 'Spazi di lavoro',
    'pt-br': 'Espaços de trabalho',
  },
})

/** The organization's own settings, a section of the account's settings. */
const ORGANIZATION_COPY: CopyTree = {
  cancel: CANCEL,
  create: wordsWithout('company_invite_only', {
    de: 'Organisation erstellen',
    en: 'Create organization',
    es: 'Crear organización',
    fr: 'Créer l’organisation',
    it: 'Crea organizzazione',
    'pt-br': 'Criar organização',
  }),
  delete: DELETE,
  deleteDescription: wordsWith(
    'workspaces',
    {
      de: 'Die Personen verlieren den Zugriff, die Arbeitsbereiche werden gelöscht und die offenen Einladungen zurückgezogen. Sie wechseln zu einer anderen Ihrer Organisationen.',
      en: 'Its people lose access, its workspaces go and its pending invitations are withdrawn. You move to another of your organizations.',
      es: 'Sus personas pierden el acceso, sus espacios se eliminan y sus invitaciones pendientes se retiran. Pasas a otra de tus organizaciones.',
      fr: 'Ses membres perdent l’accès, ses espaces de travail sont supprimés et ses invitations en attente sont annulées. Vous passez à une autre de vos organisations.',
      it: 'Le persone perdono l’accesso, gli spazi di lavoro vengono eliminati e gli inviti in sospeso revocati. Passi a un’altra delle tue organizzazioni.',
      'pt-br':
        'As pessoas perdem o acesso, os espaços são excluídos e os convites pendentes são cancelados. Você passa para outra das suas organizações.',
    },
    {
      de: 'Die Personen verlieren den Zugriff, und die offenen Einladungen werden zurückgezogen. Sie wechseln zu einer anderen Ihrer Organisationen.',
      en: 'Its people lose access and its pending invitations are withdrawn. You move to another of your organizations.',
      es: 'Sus personas pierden el acceso y sus invitaciones pendientes se retiran. Pasas a otra de tus organizaciones.',
      fr: 'Ses membres perdent l’accès et ses invitations en attente sont annulées. Vous passez à une autre de vos organisations.',
      it: 'Le persone perdono l’accesso e gli inviti in sospeso vengono revocati. Passi a un’altra delle tue organizzazioni.',
      'pt-br':
        'As pessoas perdem o acesso e os convites pendentes são cancelados. Você passa para outra das suas organizações.',
    },
  ),
  deleted: {
    de: 'Die Organisation {name} wurde gelöscht',
    en: 'The organization {name} was deleted',
    es: 'La organización {name} se eliminó',
    fr: 'L’organisation {name} a été supprimée',
    it: 'L’organizzazione {name} è stata eliminata',
    'pt-br': 'A organização {name} foi excluída',
  },
  deleteLabel: {
    de: 'Organisation löschen',
    en: 'Delete the organization',
    es: 'Eliminar la organización',
    fr: 'Supprimer l’organisation',
    it: 'Elimina l’organizzazione',
    'pt-br': 'Excluir a organização',
  },
  deleteTitle: {
    de: 'Organisation {name} löschen?',
    en: 'Delete the organization {name}?',
    es: '¿Eliminar la organización {name}?',
    fr: 'Supprimer l’organisation {name} ?',
    it: 'Eliminare l’organizzazione {name}?',
    'pt-br': 'Excluir a organização {name}?',
  },
  description: wordsWith(
    'workspaces',
    {
      de: 'Wie die Organisation heißt, ihre Adresse und wie sie arbeitet.',
      en: 'How the organization is called, its address, and how it works.',
      es: 'Cómo se llama la organización, su dirección y cómo funciona.',
      fr: 'Le nom de l’organisation, son adresse et son fonctionnement.',
      it: 'Come si chiama l’organizzazione, il suo indirizzo e come funziona.',
      'pt-br': 'Como a organização se chama, seu endereço e como ela funciona.',
    },
    {
      de: 'Wie die Organisation heißt und ihre Adresse.',
      en: 'How the organization is called, and its address.',
      es: 'Cómo se llama la organización y su dirección.',
      fr: 'Le nom de l’organisation et son adresse.',
      it: 'Come si chiama l’organizzazione e il suo indirizzo.',
      'pt-br': 'Como a organização se chama e seu endereço.',
    },
  ),
  edit: {
    de: 'Bearbeiten',
    en: 'Edit',
    es: 'Editar',
    fr: 'Modifier',
    it: 'Modifica',
    'pt-br': 'Editar',
  },
  editTitle: {
    de: 'Organisation bearbeiten',
    en: 'Edit the organization',
    es: 'Editar la organización',
    fr: 'Modifier l’organisation',
    it: 'Modifica l’organizzazione',
    'pt-br': 'Editar a organização',
  },
  kinds: {
    invitation: {
      de: '{count, plural, one {offene Einladung} other {offene Einladungen}}',
      en: '{count, plural, one {pending invitation} other {pending invitations}}',
      es: '{count, plural, one {invitación pendiente} other {invitaciones pendientes}}',
      fr: '{count, plural, one {invitation en attente} other {invitations en attente}}',
      it: '{count, plural, one {invito in sospeso} other {inviti in sospeso}}',
      'pt-br':
        '{count, plural, one {convite pendente} other {convites pendentes}}',
    },
    membership: {
      de: '{count, plural, one {Person verliert den Zugriff} other {Personen verlieren den Zugriff}}',
      en: '{count, plural, one {person loses access} other {people lose access}}',
      es: '{count, plural, one {persona pierde el acceso} other {personas pierden el acceso}}',
      fr: '{count, plural, one {personne perd l’accès} other {personnes perdent l’accès}}',
      it: '{count, plural, one {persona perde l’accesso} other {persone perdono l’accesso}}',
      'pt-br':
        '{count, plural, one {pessoa perde o acesso} other {pessoas perdem o acesso}}',
    },
    other: OTHER_KIND,
    workspace: wordsWith('workspaces', {
      de: '{count, plural, one {Arbeitsbereich wird gelöscht} other {Arbeitsbereiche werden gelöscht}}',
      en: '{count, plural, one {workspace is deleted} other {workspaces are deleted}}',
      es: '{count, plural, one {espacio se elimina} other {espacios se eliminan}}',
      fr: '{count, plural, one {espace de travail est supprimé} other {espaces de travail sont supprimés}}',
      it: '{count, plural, one {spazio di lavoro viene eliminato} other {spazi di lavoro vengono eliminati}}',
      'pt-br':
        '{count, plural, one {espaço é excluído} other {espaços são excluídos}}',
    }),
  },
  modeLabel: wordsWith('workspaces', {
    de: 'Arbeitsbereiche',
    en: 'Workspaces',
    es: 'Espacios de trabajo',
    fr: 'Espaces de travail',
    it: 'Spazi di lavoro',
    'pt-br': 'Espaços de trabalho',
  }),
  modes: wordsWith('workspaces', {
    multi: {
      de: 'Mehrere Arbeitsbereiche',
      en: 'Several workspaces',
      es: 'Varios espacios',
      fr: 'Plusieurs espaces de travail',
      it: 'Più spazi di lavoro',
      'pt-br': 'Vários espaços',
    },
    single: {
      de: 'Ein Arbeitsbereich',
      en: 'One workspace',
      es: 'Un espacio',
      fr: 'Un seul espace de travail',
      it: 'Un solo spazio di lavoro',
      'pt-br': 'Um espaço',
    },
  }),
  name: NAME,
  namePlaceholder: {
    de: 'z. B. Ribeiro Reisen',
    en: 'e.g. Ribeiro Travel',
    es: 'p. ej. Viajes Ribeiro',
    fr: 'Ex. : Ribeiro Voyages',
    it: 'Es.: Ribeiro Viaggi',
    'pt-br': 'Ex.: Ribeiro Turismo',
  },
  nameRequired: NAME_REQUIRED,
  newDescription: wordsWithout('company_invite_only', {
    de: 'Sie werden Inhaberin oder Inhaber und arbeiten sofort darin.',
    en: 'You become its owner, and work in it at once.',
    es: 'Pasas a ser su propietario y empiezas a trabajar en ella de inmediato.',
    fr: 'Vous en devenez propriétaire et y travaillez aussitôt.',
    it: 'Diventa tua e inizi subito a lavorarci.',
    'pt-br':
      'Você vira a pessoa proprietária e passa a trabalhar nela na hora.',
  }),
  newTitle: wordsWithout('company_invite_only', {
    de: 'Neue Organisation',
    en: 'New organization',
    es: 'Nueva organización',
    fr: 'Nouvelle organisation',
    it: 'Nuova organizzazione',
    'pt-br': 'Nova organização',
  }),
  notCreated: wordsWithout('company_invite_only', {
    de: 'Die Organisation wurde nicht erstellt',
    en: 'The organization was not created',
    es: 'La organización no se creó',
    fr: 'L’organisation n’a pas été créée',
    it: 'L’organizzazione non è stata creata',
    'pt-br': 'A organização não foi criada',
  }),
  notSaved: {
    de: 'Die Organisation wurde nicht gespeichert',
    en: 'The organization was not saved',
    es: 'La organización no se guardó',
    fr: 'L’organisation n’a pas été enregistrée',
    it: 'L’organizzazione non è stata salvata',
    'pt-br': 'A organização não foi salva',
  },
  save: SAVE,
  saved: {
    de: 'Die Organisation wurde gespeichert',
    en: 'The organization was saved',
    es: 'La organización se guardó',
    fr: 'L’organisation a été enregistrée',
    it: 'L’organizzazione è stata salvata',
    'pt-br': 'A organização foi salva',
  },
  slug: {
    de: 'Adresse',
    en: 'Address',
    es: 'Dirección',
    fr: 'Adresse',
    it: 'Indirizzo',
    'pt-br': 'Endereço',
  },
  slugHint: {
    de: 'Kleinbuchstaben, Zahlen und Bindestriche. Auf der Plattform einmalig.',
    en: 'Lowercase letters, numbers and hyphens; unique on the platform.',
    es: 'Minúsculas, números y guiones; única en la plataforma.',
    fr: 'Lettres minuscules, chiffres et traits d’union. Unique sur la plateforme.',
    it: 'Lettere minuscole, numeri e trattini. Unico nella piattaforma.',
    'pt-br': 'Letras minúsculas, números e hífens; único na plataforma.',
  },
  slugInvalid: {
    de: 'Verwenden Sie nur Kleinbuchstaben, Zahlen und Bindestriche.',
    en: 'Use lowercase letters, numbers and hyphens only.',
    es: 'Usa solo minúsculas, números y guiones.',
    fr: 'Utilisez uniquement des lettres minuscules, des chiffres et des traits d’union.',
    it: 'Usa solo lettere minuscole, numeri e trattini.',
    'pt-br': 'Use apenas letras minúsculas, números e hífens.',
  },
  slugPlaceholder: {
    de: 'ribeiro-reisen',
    en: 'ribeiro-travel',
    es: 'viajes-ribeiro',
    fr: 'ribeiro-voyages',
    it: 'ribeiro-viaggi',
    'pt-br': 'ribeiro-turismo',
  },
  slugTooltip: {
    de: 'Die Adresse bezeichnet die Organisation in Links und bei der Anmeldung. Wenn Sie sie ändern, funktionieren bereits geteilte Links nicht mehr.',
    en: 'The address names the organization in links and sign-in. Changing it breaks the links already shared.',
    es: 'La dirección identifica a la organización en los enlaces y el inicio de sesión. Cambiarla rompe los enlaces ya compartidos.',
    fr: 'L’adresse identifie l’organisation dans les liens et à la connexion. La modifier rend inutilisables les liens déjà partagés.',
    it: 'L’indirizzo identifica l’organizzazione nei link e nell’accesso. Se lo cambi, i link già condivisi smettono di funzionare.',
    'pt-br':
      'O endereço identifica a organização nos links e na entrada. Mudá-lo quebra os links já compartilhados.',
  },
  title: {
    de: 'Organisation',
    en: 'Organization',
    es: 'Organización',
    fr: 'Organisation',
    it: 'Organizzazione',
    'pt-br': 'Organização',
  },
  wholeRequired: wordsWith('workspaces', {
    de: 'Nur für die ganze Organisation möglich, nicht innerhalb eines Arbeitsbereichs.',
    en: 'Done for the whole organization, not inside a workspace.',
    es: 'Solo se hace en toda la organización, no dentro de un espacio.',
    fr: 'Possible uniquement pour toute l’organisation, pas dans un espace de travail.',
    it: 'Si fa solo per tutta l’organizzazione, non in uno spazio di lavoro.',
    'pt-br': 'Só é possível na organização inteira, não dentro de um espaço.',
  }),
  workspaceModeHint: wordsWith('workspaces', {
    de: 'Um zu einem zurückzukehren, müssen zuerst alle anderen Arbeitsbereiche gelöscht werden.',
    en: 'Going back to one needs every other workspace deleted first.',
    es: 'Volver a uno exige eliminar antes los demás espacios.',
    fr: 'Pour revenir à un seul, supprimez d’abord tous les autres espaces de travail.',
    it: 'Per tornare a uno solo, elimina prima tutti gli altri spazi di lavoro.',
    'pt-br': 'Voltar a um exige excluir antes os outros espaços.',
  }),
  workspaceModeTooltip: wordsWith('workspaces', {
    de: 'In einem Arbeitsbereich sehen alle alles. Bei mehreren kann jedes Mitglied Zugriff auf die gesamte Organisation oder nur auf einen Arbeitsbereich erhalten.',
    en: 'In one workspace, everyone sees everything. In several, each member can be given access to the whole organization or to one workspace only.',
    es: 'En un espacio, todos lo ven todo. En varios, cada miembro puede tener acceso a toda la organización o a un solo espacio.',
    fr: 'Avec un seul espace de travail, tout le monde voit tout. Avec plusieurs, chaque membre peut avoir accès à toute l’organisation ou à un seul espace de travail.',
    it: 'Con un solo spazio di lavoro tutti vedono tutto. Con più spazi di lavoro, ogni membro può avere accesso all’intera organizzazione o a uno solo.',
    'pt-br':
      'Em um espaço, todos veem tudo. Em vários, cada membro pode ter acesso à organização inteira ou a um único espaço.',
  }),
}

/** The organization and workspace the session acts for: the card above the rail, when there is something to switch to. */
const SWITCHER_COPY: CopyTree = {
  byInvitation: wordsWith('company_invite_only', {
    de: 'Sie gehören noch zu keiner Organisation. Der Zugang erfolgt per Einladung: Bitten Sie die Verwaltung darum.',
    en: 'You are in no organization yet. You enter one by invitation: ask an administrator for it.',
    es: 'Todavía no estás en ninguna organización. Se entra por invitación: pídela a quien administra.',
    fr: 'Vous n’êtes encore dans aucune organisation. On y entre sur invitation : demandez-la à l’administration.',
    it: 'Non sei ancora in nessuna organizzazione. Si entra su invito: chiedilo a chi amministra.',
    'pt-br':
      'Você ainda não está em nenhuma organização. A entrada é por convite: peça a quem administra.',
  }),
  label: {
    de: 'Wo Sie gerade arbeiten',
    en: 'Where you are working',
    es: 'Dónde estás trabajando',
    fr: 'Où vous travaillez',
    it: 'Dove stai lavorando',
    'pt-br': 'Onde você está trabalhando',
  },
  notSwitched: {
    de: 'Sie sind noch dort, wo Sie waren',
    en: 'You are still where you were',
    es: 'Sigues donde estabas',
    fr: 'Vous êtes toujours au même endroit',
    it: 'Sei ancora dove eri',
    'pt-br': 'Você continua onde estava',
  },
  organizations: {
    de: 'Organisationen',
    en: 'Organizations',
    es: 'Organizaciones',
    fr: 'Organisations',
    it: 'Organizzazioni',
    'pt-br': 'Organizações',
  },
  switched: {
    de: 'Sie arbeiten jetzt in {name}',
    en: 'You are now working in {name}',
    es: 'Ahora trabajas en {name}',
    fr: 'Vous travaillez maintenant dans {name}',
    it: 'Ora stai lavorando in {name}',
    'pt-br': 'Agora você está em {name}',
  },
  wholeOrganization: WHOLE_ORGANIZATION,
  workspaces: wordsWith('workspaces', {
    de: 'Arbeitsbereiche',
    en: 'Workspaces',
    es: 'Espacios de trabajo',
    fr: 'Espaces de travail',
    it: 'Spazi di lavoro',
    'pt-br': 'Espaços de trabalho',
  }),
}

export const CONSOLE_COPY: CopyTree = {
  invitations: INVITATIONS_COPY,
  members: MEMBERS_COPY,
  organization: ORGANIZATION_COPY,
  // The role editor lists the permissions by group: the console says their words.
  permissions: PERMISSIONS_COPY,
  roles: ROLES_COPY,
  shippedPermissions: shippedPermissionsTree(),
  switcher: SWITCHER_COPY,
  workspaces: WORKSPACES_COPY,
}

const PLATFORM: Copy = {
  de: 'Plattform',
  en: 'Platform',
  es: 'Plataforma',
  fr: 'Plateforme',
  it: 'Piattaforma',
  'pt-br': 'Plataforma',
}

const CREATED: Copy = {
  de: 'Erstellt',
  en: 'Created',
  es: 'Creado',
  fr: 'Création',
  it: 'Creazione',
  'pt-br': 'Criado em',
}

const STATUS: Copy = {
  de: 'Status',
  en: 'Status',
  es: 'Estado',
  fr: 'Statut',
  it: 'Stato',
  'pt-br': 'Situação',
}

const ACTIVE: Copy = {
  de: 'Aktiv',
  en: 'Active',
  es: 'Activo',
  fr: 'Actif',
  it: 'Attivo',
  'pt-br': 'Ativo',
}

const SUSPENDED: Copy = {
  de: 'Gesperrt',
  en: 'Suspended',
  es: 'Suspendido',
  fr: 'Suspendu',
  it: 'Sospeso',
  'pt-br': 'Suspenso',
}

/** The organizations of the platform, read across tenants. */
const PLATFORM_ORGANIZATIONS_COPY: CopyTree = {
  activeSince: {
    de: 'Arbeitet wie gewohnt. Erstellt:',
    en: 'Working as usual. Created:',
    es: 'Funciona con normalidad. Creada:',
    fr: 'Fonctionne normalement. Création :',
    it: 'Funziona normalmente. Creazione:',
    'pt-br': 'Funcionando normalmente. Criada:',
  },
  activeTitle: {
    de: 'Aktive Organisation',
    en: 'Active organization',
    es: 'Organización activa',
    fr: 'Organisation active',
    it: 'Organizzazione attiva',
    'pt-br': 'Organização ativa',
  },
  added: {
    de: 'Hinzugefügt',
    en: 'Added',
    es: 'Agregado',
    fr: 'Ajout',
    it: 'Aggiunta',
    'pt-br': 'Adicionado',
  },
  create: wordsWith('company_invite_only', {
    de: 'Organisation anlegen',
    en: 'Create organization',
    es: 'Crear organización',
    fr: 'Créer l’organisation',
    it: 'Crea organizzazione',
    'pt-br': 'Criar organização',
  }),
  created: CREATED,
  createdNotice: wordsWith('company_invite_only', {
    de: 'Organisation angelegt. {contact} ist eingeladen, sie zu übernehmen.',
    en: 'Organization created. {contact} is invited to own it.',
    es: 'Organización creada. {contact} fue invitado a ser su propietario.',
    fr: 'Organisation créée. {contact} est invité à en devenir propriétaire.',
    it: 'Organizzazione creata. {contact} è stato invitato a diventarne proprietario.',
    'pt-br':
      'Organização criada. {contact} foi convidado para ser o proprietário dela.',
  }),
  description: {
    de: 'Alle Organisationen der Plattform, die neuesten zuerst.',
    en: 'Every organization on the platform, newest first.',
    es: 'Todas las organizaciones de la plataforma, las más nuevas primero.',
    fr: 'Toutes les organisations de la plateforme, les plus récentes d’abord.',
    it: 'Tutte le organizzazioni della piattaforma, prima le più recenti.',
    'pt-br': 'Todas as organizações da plataforma, as mais novas primeiro.',
  },
  detail: {
    de: 'Organisation',
    en: 'Organization',
    es: 'Organización',
    fr: 'Organisation',
    it: 'Organizzazione',
    'pt-br': 'Organização',
  },
  empty: {
    de: 'Keine passende Organisation',
    en: 'No organization matches',
    es: 'Ninguna organización coincide',
    fr: 'Aucune organisation trouvée',
    it: 'Nessuna organizzazione trovata',
    'pt-br': 'Nenhuma organização encontrada',
  },
  emptyDescription: {
    de: 'Versuchen Sie einen anderen Begriff oder löschen Sie die Filter.',
    en: 'Try another term, or clear the filters.',
    es: 'Prueba otro término o quita los filtros.',
    fr: 'Essayez un autre terme ou effacez les filtres.',
    it: 'Prova un altro termine o cancella i filtri.',
    'pt-br': 'Tente outro termo ou limpe os filtros.',
  },
  identification: {
    de: 'Identifikation',
    en: 'Identification',
    es: 'Identificación',
    fr: 'Identification',
    it: 'Identificazione',
    'pt-br': 'Identificação',
  },
  invitations: wordsWith('company_invite_only', {
    de: 'Einladungen',
    en: 'Invitations',
    es: 'Invitaciones',
    fr: 'Invitations',
    it: 'Inviti',
    'pt-br': 'Convites',
  }),
  inviteFirstOwner: wordsWith('company_invite_only', {
    de: 'Ersten Inhaber einladen',
    en: 'Invite the first owner',
    es: 'Invitar al primer propietario',
    fr: 'Inviter le premier propriétaire',
    it: 'Invita il primo proprietario',
    'pt-br': 'Convidar o primeiro proprietário',
  }),
  inviteFirstOwnerDescription: wordsWith('company_invite_only', {
    de: 'Niemand gehört zu dieser Organisation. Wer annimmt, wird ihr Inhaber.',
    en: 'Nobody belongs to this organization. Whoever accepts becomes its owner.',
    es: 'Nadie pertenece a esta organización. Quien acepte será su propietario.',
    fr: 'Personne ne fait partie de cette organisation. Qui accepte en devient propriétaire.',
    it: 'Nessuno fa parte di questa organizzazione. Chi accetta ne diventa proprietario.',
    'pt-br':
      'Ninguém faz parte desta organização. Quem aceitar será o proprietário dela.',
  }),
  kindLabel: {
    de: 'Art',
    en: 'Kind',
    es: 'Tipo',
    fr: 'Type',
    it: 'Tipo',
    'pt-br': 'Tipo',
  },
  kinds: {
    customer: {
      de: 'Kunde',
      en: 'Customer',
      es: 'Cliente',
      fr: 'Client',
      it: 'Cliente',
      'pt-br': 'Cliente',
    },
    platform: PLATFORM,
  },
  kindTooltip: {
    de: 'Ein Kunde ist eine Organisation, die das Produkt nutzt. Die Plattform ist der Betreiber selbst: das Team, das sie über dieses Backoffice betreibt.',
    en: 'A customer is an organization that uses the product. The platform is the operator itself: the team that runs it, from this backoffice.',
    es: 'Un cliente es una organización que usa el producto. La plataforma es el propio operador: el equipo que lo opera desde este backoffice.',
    fr: 'Un client est une organisation qui utilise le produit. La plateforme est l’opérateur lui-même : l’équipe qui la gère, depuis ce backoffice.',
    it: 'Un cliente è un’organizzazione che usa il prodotto. La piattaforma è l’operatore stesso: il team che la gestisce da questo backoffice.',
    'pt-br':
      'Cliente é uma organização que usa o produto. Plataforma é o próprio operador: a equipe que o opera, a partir deste backoffice.',
  },
  members: {
    de: 'Mitglieder',
    en: 'Members',
    es: 'Miembros',
    fr: 'Membres',
    it: 'Membri',
    'pt-br': 'Membros',
  },
  modeLabel: wordsWith('workspaces', {
    de: 'Arbeitsbereiche',
    en: 'Workspaces',
    es: 'Espacios de trabajo',
    fr: 'Espaces de travail',
    it: 'Spazi di lavoro',
    'pt-br': 'Espaços de trabalho',
  }),
  modes: wordsWith('workspaces', {
    multi: {
      de: 'Mehrere Arbeitsbereiche',
      en: 'Several workspaces',
      es: 'Varios espacios',
      fr: 'Plusieurs espaces de travail',
      it: 'Più spazi di lavoro',
      'pt-br': 'Vários espaços',
    },
    single: {
      de: 'Ein Arbeitsbereich',
      en: 'One workspace',
      es: 'Un espacio',
      fr: 'Un seul espace de travail',
      it: 'Un solo spazio di lavoro',
      'pt-br': 'Um espaço',
    },
  }),
  name: NAME,
  namePlaceholder: wordsWith('company_invite_only', {
    de: 'Acme Reisen',
    en: 'Acme Travel',
    es: 'Acme Viajes',
    fr: 'Acme Voyages',
    it: 'Acme Viaggi',
    'pt-br': 'Acme Viagens',
  }),
  nameRequired: wordsWith('company_invite_only', {
    de: 'Geben Sie den Namen der Organisation ein.',
    en: 'Enter the organization’s name.',
    es: 'Introduce el nombre de la organización.',
    fr: 'Saisissez le nom de l’organisation.',
    it: 'Inserisci il nome dell’organizzazione.',
    'pt-br': 'Informe o nome da organização.',
  }),
  new: wordsWith('company_invite_only', {
    de: 'Neue Organisation',
    en: 'New organization',
    es: 'Nueva organización',
    fr: 'Nouvelle organisation',
    it: 'Nuova organizzazione',
    'pt-br': 'Nova organização',
  }),
  newDescription: wordsWith('company_invite_only', {
    de: 'Die Organisation wird angelegt und ihr erster Inhaber eingeladen.',
    en: 'The organization is created, and its first owner is invited.',
    es: 'Se crea la organización y se invita a su primer propietario.',
    fr: 'L’organisation est créée et son premier propriétaire est invité.',
    it: 'L’organizzazione viene creata e il suo primo proprietario è invitato.',
    'pt-br':
      'A organização é criada, e o primeiro proprietário dela é convidado.',
  }),
  noInvitations: wordsWith('company_invite_only', {
    de: 'Keine Einladungen',
    en: 'No invitations',
    es: 'Sin invitaciones',
    fr: 'Aucune invitation',
    it: 'Nessun invito',
    'pt-br': 'Nenhum convite',
  }),
  noInvitationsDescription: wordsWith('company_invite_only', {
    de: 'Die Einladungen der Organisation erscheinen hier.',
    en: 'The organization’s invitations appear here.',
    es: 'Las invitaciones de la organización aparecen aquí.',
    fr: 'Les invitations de l’organisation apparaissent ici.',
    it: 'Gli inviti dell’organizzazione appaiono qui.',
    'pt-br': 'Os convites da organização aparecem aqui.',
  }),
  noMembers: {
    de: 'Noch gehört niemand dazu',
    en: 'Nobody belongs to it yet',
    es: 'Todavía no tiene miembros',
    fr: 'Personne n’en fait encore partie',
    it: 'Nessuno ne fa ancora parte',
    'pt-br': 'Ninguém faz parte dela ainda',
  },
  noMembersDescription: {
    de: 'Die Mitglieder erscheinen hier, sobald jemand beitritt.',
    en: 'Its members appear here once someone joins.',
    es: 'Sus miembros aparecen aquí cuando alguien se une.',
    fr: 'Ses membres apparaissent ici dès que quelqu’un la rejoint.',
    it: 'I membri appaiono qui quando qualcuno entra.',
    'pt-br': 'Os membros aparecem aqui quando alguém entra.',
  },
  notCreated: wordsWith('company_invite_only', {
    de: 'Die Organisation wurde nicht angelegt',
    en: 'The organization was not created',
    es: 'No se creó la organización',
    fr: 'L’organisation n’a pas été créée',
    it: 'L’organizzazione non è stata creata',
    'pt-br': 'A organização não foi criada',
  }),
  overview: {
    de: 'Übersicht',
    en: 'Overview',
    es: 'Resumen',
    fr: 'Vue d’ensemble',
    it: 'Panoramica',
    'pt-br': 'Visão geral',
  },
  ownerInvited: wordsWith('company_invite_only', {
    de: '{contact} ist als erster Inhaber eingeladen.',
    en: '{contact} is invited as the first owner.',
    es: '{contact} fue invitado como primer propietario.',
    fr: '{contact} est invité comme premier propriétaire.',
    it: '{contact} è stato invitato come primo proprietario.',
    'pt-br': '{contact} foi convidado como primeiro proprietário.',
  }),
  person: {
    de: 'Person',
    en: 'Person',
    es: 'Persona',
    fr: 'Personne',
    it: 'Persona',
    'pt-br': 'Pessoa',
  },
  reinstate: {
    de: 'Wieder aktivieren',
    en: 'Reinstate',
    es: 'Reactivar',
    fr: 'Réactiver',
    it: 'Riattiva',
    'pt-br': 'Reativar',
  },
  reinstateDescription: {
    de: 'Alle darin erhalten ihren Zugriff zurück.',
    en: 'Everyone in it gets their access back.',
    es: 'Todos sus miembros recuperan el acceso.',
    fr: 'Tous ses membres retrouvent leur accès.',
    it: 'Tutti i suoi membri riottengono l’accesso.',
    'pt-br': 'Todos dela recuperam o acesso.',
  },
  reinstatedNotice: {
    de: '{name} ist wieder aktiv.',
    en: '{name} is active again.',
    es: '{name} vuelve a estar activa.',
    fr: '{name} est de nouveau active.',
    it: '{name} è di nuovo attiva.',
    'pt-br': '{name} está ativa de novo.',
  },
  reinstateTitle: {
    de: '{name} wieder aktivieren?',
    en: 'Reinstate {name}?',
    es: '¿Reactivar {name}?',
    fr: 'Réactiver {name} ?',
    it: 'Riattivare {name}?',
    'pt-br': 'Reativar {name}?',
  },
  role: ROLE,
  scope: SCOPE,
  // The rule the term follows rides in the field's name: what is searched.
  search: {
    de: 'Organisationen suchen',
    en: 'Search organizations',
    es: 'Buscar organizaciones',
    fr: 'Rechercher des organisations',
    it: 'Cerca organizzazioni',
    'pt-br': 'Pesquisar organizações',
  },
  searchPlaceholder: {
    de: 'Nach Name oder Adresse suchen',
    en: 'Search by name or address',
    es: 'Buscar por nombre o dirección',
    fr: 'Rechercher par nom ou adresse',
    it: 'Cerca per nome o indirizzo',
    'pt-br': 'Pesquise por nome ou endereço',
  },
  slug: {
    de: 'Adresse',
    en: 'Address',
    es: 'Dirección',
    fr: 'Adresse',
    it: 'Indirizzo',
    'pt-br': 'Endereço',
  },
  status: STATUS,
  statuses: {
    active: ACTIVE,
    suspended: SUSPENDED,
  },
  statusTooltip: {
    de: 'Eine aktive Organisation arbeitet wie gewohnt. Eine gesperrte ist für alle darin geschlossen: Niemand meldet sich bei ihr an, bis sie wieder aktiv ist.',
    en: 'An active organization works as usual. A suspended one is closed to everyone in it: nobody signs in to it until it is active again.',
    es: 'Una organización activa funciona con normalidad. Una suspendida queda cerrada para todos sus miembros: nadie entra en ella hasta que vuelva a estar activa.',
    fr: 'Une organisation active fonctionne normalement. Une organisation suspendue est fermée à tous ses membres : personne ne s’y connecte tant qu’elle n’est pas réactivée.',
    it: 'Un’organizzazione attiva funziona normalmente. Una sospesa è chiusa a tutti i suoi membri: nessuno vi accede finché non torna attiva.',
    'pt-br':
      'Uma organização ativa funciona normalmente. Uma suspensa fica fechada para todos dela: ninguém entra nela até que volte a ficar ativa.',
  },
  suspend: {
    de: 'Sperren',
    en: 'Suspend',
    es: 'Suspender',
    fr: 'Suspendre',
    it: 'Sospendi',
    'pt-br': 'Suspender',
  },
  suspendDescription: {
    de: 'Niemand meldet sich bei ihr an, bis Sie sie wieder aktivieren. Nichts wird gelöscht.',
    en: 'Nobody signs in to it until you reinstate it. Nothing is deleted.',
    es: 'Nadie entra en ella hasta que la reactives. No se elimina nada.',
    fr: 'Personne ne s’y connecte tant que vous ne la réactivez pas. Rien n’est supprimé.',
    it: 'Nessuno vi accede finché non la riattivi. Nulla viene eliminato.',
    'pt-br': 'Ninguém entra nela até você reativar. Nada é apagado.',
  },
  suspendedDescription: {
    de: 'Für alle darin geschlossen: Niemand meldet sich bei ihr an, bis sie wieder aktiv ist.',
    en: 'Closed to everyone in it: nobody signs in to it until it is active again.',
    es: 'Cerrada para todos sus miembros: nadie entra en ella hasta que vuelva a estar activa.',
    fr: 'Fermée à tous ses membres : personne ne s’y connecte tant qu’elle n’est pas réactivée.',
    it: 'Chiusa a tutti i suoi membri: nessuno vi accede finché non torna attiva.',
    'pt-br':
      'Fechada para todos dela: ninguém entra nela até que volte a ficar ativa.',
  },
  suspendedNotice: {
    de: '{name} ist gesperrt.',
    en: '{name} is suspended.',
    es: '{name} está suspendida.',
    fr: '{name} est suspendue.',
    it: '{name} è sospesa.',
    'pt-br': '{name} está suspensa.',
  },
  suspendedTitle: {
    de: 'Gesperrte Organisation',
    en: 'Suspended organization',
    es: 'Organización suspendida',
    fr: 'Organisation suspendue',
    it: 'Organizzazione sospesa',
    'pt-br': 'Organização suspensa',
  },
  suspendTitle: {
    de: '{name} sperren?',
    en: 'Suspend {name}?',
    es: '¿Suspender {name}?',
    fr: 'Suspendre {name} ?',
    it: 'Sospendere {name}?',
    'pt-br': 'Suspender {name}?',
  },
  suspensionOther: OTHER_KIND,
  suspensionReach: {
    de: '{count, plural, one {Person verliert den Zugriff} other {Personen verlieren den Zugriff}}',
    en: '{count, plural, one {person loses access} other {people lose access}}',
    es: '{count, plural, one {persona pierde el acceso} other {personas pierden el acceso}}',
    fr: '{count, plural, one {personne perd l’accès} other {personnes perdent l’accès}}',
    it: '{count, plural, one {persona perde l’accesso} other {persone perdono l’accesso}}',
    'pt-br':
      '{count, plural, one {pessoa perde o acesso} other {pessoas perdem o acesso}}',
  },
  title: {
    de: 'Organisationen',
    en: 'Organizations',
    es: 'Organizaciones',
    fr: 'Organisations',
    it: 'Organizzazioni',
    'pt-br': 'Organizações',
  },
  wholeOrganization: WHOLE_ORGANIZATION,
}

/** The people of the platform, read across tenants. */
const PEOPLE_COPY: CopyTree = {
  account: {
    de: 'Konto',
    en: 'Account',
    es: 'Cuenta',
    fr: 'Compte',
    it: 'Account',
    'pt-br': 'Conta',
  },
  audienceFilter: wordsWithout('company', {
    de: 'Gruppe',
    en: 'Group',
    es: 'Grupo',
    fr: 'Groupe',
    it: 'Gruppo',
    'pt-br': 'Grupo',
  }),
  audiences: wordsWithout('company', AUDIENCES),
  contact: {
    de: 'Kontakt',
    en: 'Contact',
    es: 'Contacto',
    fr: 'Contact',
    it: 'Contatto',
    'pt-br': 'Contato',
  },
  created: CREATED,
  description: {
    de: 'Alle Personen mit einem Konto auf der Plattform, die neuesten zuerst.',
    en: 'Every person with an account on the platform, newest first.',
    es: 'Todas las personas con cuenta en la plataforma, las más nuevas primero.',
    fr: 'Toutes les personnes ayant un compte sur la plateforme, les plus récentes d’abord.',
    it: 'Tutte le persone con un account sulla piattaforma, prima le più recenti.',
    'pt-br':
      'Todas as pessoas com conta na plataforma, as mais novas primeiro.',
  },
  detail: {
    de: 'Person',
    en: 'Person',
    es: 'Persona',
    fr: 'Personne',
    it: 'Persona',
    'pt-br': 'Pessoa',
  },
  email: wordsWith('email', EMAIL),
  emailFilter: wordsWith('email', {
    de: 'E-Mail-Adresse',
    en: 'Email',
    es: 'Correo',
    fr: 'Adresse e-mail',
    it: 'Indirizzo email',
    'pt-br': 'E-mail',
  }),
  empty: {
    de: 'Keine passende Person',
    en: 'Nobody matches',
    es: 'Nadie coincide',
    fr: 'Personne ne correspond',
    it: 'Nessuna persona trovata',
    'pt-br': 'Ninguém encontrado',
  },
  emptyDescription: wordsWith(
    'email_required',
    {
      de: 'Versuchen Sie einen anderen Namen oder eine andere E-Mail-Adresse.',
      en: 'Try another name or e-mail.',
      es: 'Prueba otro nombre o correo.',
      fr: 'Essayez un autre nom ou une autre adresse e-mail.',
      it: 'Prova un altro nome o un’altra email.',
      'pt-br': 'Tente outro nome ou e-mail.',
    },
    {
      de: 'Versuchen Sie einen anderen Namen oder eine andere Telefonnummer.',
      en: 'Try another name or phone.',
      es: 'Prueba otro nombre o teléfono.',
      fr: 'Essayez un autre nom ou un autre téléphone.',
      it: 'Prova un altro nome o un altro telefono.',
      'pt-br': 'Tente outro nome ou telefone.',
    },
  ),
  filterOrganization: wordsWith('company', {
    de: 'Organisation',
    en: 'Organization',
    es: 'Organización',
    fr: 'Organisation',
    it: 'Organizzazione',
    'pt-br': 'Organização',
  }),
  filterOrganizationPlaceholder: wordsWith('company', {
    de: 'Organisation auswählen',
    en: 'Choose the organization',
    es: 'Elige la organización',
    fr: 'Choisissez l’organisation',
    it: 'Scegli l’organizzazione',
    'pt-br': 'Escolha a organização',
  }),
  lastSignIn: {
    de: 'Letzte Anmeldung',
    en: 'Last sign-in',
    es: 'Último inicio de sesión',
    fr: 'Dernière connexion',
    it: 'Ultimo accesso',
    'pt-br': 'Último acesso',
  },
  locale: {
    de: 'Sprache',
    en: 'Language',
    es: 'Idioma',
    fr: 'Langue',
    it: 'Lingua',
    'pt-br': 'Idioma',
  },
  membershipStatus: wordsWith('company', {
    active: ACTIVE,
    suspended: SUSPENDED,
  }),
  memberships: wordsWith('company', {
    de: 'Organisationen',
    en: 'Organizations',
    es: 'Organizaciones',
    fr: 'Organisations',
    it: 'Organizzazioni',
    'pt-br': 'Organizações',
  }),
  moreOrganizations: wordsWith('company', {
    de: '+{count, number}',
    en: '+{count, number}',
    es: '+{count, number}',
    fr: '+{count, number}',
    it: '+{count, number}',
    'pt-br': '+{count, number}',
  }),
  moreOrganizationsLabel: wordsWith('company', {
    de: '{count, plural, one {# weitere Organisation} other {# weitere Organisationen}}',
    en: '{count, plural, one {# more organization} other {# more organizations}}',
    es: '{count, plural, one {# organización más} other {# organizaciones más}}',
    fr: '{count, plural, one {# autre organisation} other {# autres organisations}}',
    it: '{count, plural, one {# altra organizzazione} other {# altre organizzazioni}}',
    'pt-br':
      '{count, plural, one {Mais # organização} other {Mais # organizações}}',
  }),
  never: {
    de: 'Nie',
    en: 'Never',
    es: 'Nunca',
    fr: 'Jamais',
    it: 'Mai',
    'pt-br': 'Nunca',
  },
  newCustomer: wordsWith('customer_by_team', {
    action: {
      de: 'Kunden anlegen',
      en: 'Register customer',
      es: 'Registrar cliente',
      fr: 'Enregistrer un client',
      it: 'Registra cliente',
      'pt-br': 'Cadastrar cliente',
    },
    cancel: CANCEL,
    created: {
      de: 'Das Konto von {name} wurde angelegt',
      en: 'The account of {name} was created',
      es: 'La cuenta de {name} se creó',
      fr: 'Le compte de {name} a été créé',
      it: 'L’account di {name} è stato creato',
      'pt-br': 'A conta de {name} foi criada',
    },
    description: wordsWith(
      'customer_notice_email',
      {
        de: 'Die Person erhält eine E-Mail und übernimmt das Konto beim ersten Anmelden.',
        en: 'The person receives an email, and takes the account at their first sign-in.',
        es: 'La persona recibe un correo y asume la cuenta al entrar por primera vez.',
        fr: 'La personne reçoit un e-mail et prend le compte à sa première connexion.',
        it: 'La persona riceve un’email e prende l’account al primo accesso.',
        'pt-br':
          'A pessoa recebe um e-mail e assume a conta na primeira entrada.',
      },
      {
        de: 'Die Person erhält eine WhatsApp-Nachricht und übernimmt das Konto beim ersten Anmelden.',
        en: 'The person receives a WhatsApp message, and takes the account at their first sign-in.',
        es: 'La persona recibe un mensaje de WhatsApp y asume la cuenta al entrar por primera vez.',
        fr: 'La personne reçoit un message WhatsApp et prend le compte à sa première connexion.',
        it: 'La persona riceve un messaggio WhatsApp e prende l’account al primo accesso.',
        'pt-br':
          'A pessoa recebe uma mensagem no WhatsApp e assume a conta na primeira entrada.',
      },
    ),
    email: wordsWith('email_required', EMAIL),
    emailInvalid: wordsWith('email_required', {
      de: 'Geben Sie eine gültige E-Mail-Adresse ein.',
      en: 'Enter a valid email address.',
      es: 'Introduce un correo electrónico válido.',
      fr: 'Saisissez une adresse e-mail valide.',
      it: 'Inserisci un indirizzo email valido.',
      'pt-br': 'Informe um e-mail válido.',
    }),
    emailPlaceholder: wordsWith('email_required', {
      de: 'name@firma.de',
      en: 'name@company.com',
      es: 'nombre@empresa.com',
      fr: 'nom@entreprise.fr',
      it: 'nome@azienda.it',
      'pt-br': 'nome@empresa.com',
    }),
    name: NAME,
    namePlaceholder: {
      de: 'Ana Ribeiro',
      en: 'Ana Ribeiro',
      es: 'Ana Ribeiro',
      fr: 'Ana Ribeiro',
      it: 'Ana Ribeiro',
      'pt-br': 'Ana Ribeiro',
    },
    nameRequired: NAME_REQUIRED,
    notCreated: {
      de: 'Das Konto wurde nicht angelegt',
      en: 'The account was not created',
      es: 'La cuenta no se creó',
      fr: 'Le compte n’a pas été créé',
      it: 'L’account non è stato creato',
      'pt-br': 'A conta não foi criada',
    },
    phone: wordsWith('phone_required', PHONE_COPY),
    submit: {
      de: 'Konto anlegen',
      en: 'Create account',
      es: 'Crear cuenta',
      fr: 'Créer le compte',
      it: 'Crea account',
      'pt-br': 'Criar conta',
    },
    title: {
      de: 'Neuer Kunde',
      en: 'New customer',
      es: 'Nuevo cliente',
      fr: 'Nouveau client',
      it: 'Nuovo cliente',
      'pt-br': 'Novo cliente',
    },
  }),
  noMemberships: wordsWith('company', {
    de: 'Gehört zu keiner Organisation',
    en: 'They belong to no organization',
    es: 'No pertenece a ninguna organización',
    fr: 'Ne fait partie d’aucune organisation',
    it: 'Non fa parte di nessuna organizzazione',
    'pt-br': 'Não faz parte de nenhuma organização',
  }),
  noMembershipsDescription: wordsWith('company', {
    de: 'Die Person hat alle ihre Organisationen verlassen oder wurde daraus entfernt.',
    en: 'They left every organization they belonged to, or were removed from it.',
    es: 'Dejó todas las organizaciones a las que pertenecía, o se le quitó de ellas.',
    fr: 'Cette personne a quitté toutes ses organisations ou en a été retirée.',
    it: 'Questa persona ha lasciato tutte le sue organizzazioni o ne è stata rimossa.',
    'pt-br':
      'Saiu de todas as organizações de que fazia parte, ou foi removida delas.',
  }),
  organization: wordsWith('company', {
    de: 'Organisation',
    en: 'Organization',
    es: 'Organización',
    fr: 'Organisation',
    it: 'Organizzazione',
    'pt-br': 'Organização',
  }),
  overview: wordsWith('company', {
    de: 'Übersicht',
    en: 'Overview',
    es: 'Resumen',
    fr: 'Vue d’ensemble',
    it: 'Panoramica',
    'pt-br': 'Visão geral',
  }),
  person: {
    de: 'Person',
    en: 'Person',
    es: 'Persona',
    fr: 'Personne',
    it: 'Persona',
    'pt-br': 'Pessoa',
  },
  phone: wordsWith('phone', {
    de: 'Telefon',
    en: 'Phone',
    es: 'Teléfono',
    fr: 'Téléphone',
    it: 'Telefono',
    'pt-br': 'Telefone',
  }),
  role: wordsWith('company', ROLE),
  roles: wordsWithout('company', {
    de: 'Rollen',
    en: 'Roles',
    es: 'Roles',
    fr: 'Rôles',
    it: 'Ruoli',
    'pt-br': 'Papéis',
  }),
  scope: SCOPE,
  // The rule the term follows rides in the field's name: what is searched.
  search: {
    de: 'Personen suchen',
    en: 'Search people',
    es: 'Buscar personas',
    fr: 'Rechercher des personnes',
    it: 'Cerca persone',
    'pt-br': 'Pesquisar pessoas',
  },
  searchPlaceholder: PEOPLE_SEARCH_PLACEHOLDER,
  since: wordsWith('company', {
    de: 'Seit',
    en: 'Since',
    es: 'Desde',
    fr: 'Depuis',
    it: 'Dal',
    'pt-br': 'Desde',
  }),
  status: wordsWith('company', STATUS),
  title: {
    de: 'Personen',
    en: 'People',
    es: 'Personas',
    fr: 'Personnes',
    it: 'Persone',
    'pt-br': 'Pessoas',
  },
  unverified: {
    de: 'Nicht bestätigt',
    en: 'Not verified',
    es: 'Sin verificar',
    fr: 'Non vérifié',
    it: 'Non verificato',
    'pt-br': 'Não verificado',
  },
  unverifiedTitle: verifiedContactWords({
    email: {
      de: 'E-Mail-Adresse noch nicht bestätigt',
      en: 'Email not verified yet',
      es: 'Correo aún sin verificar',
      fr: 'Adresse e-mail pas encore vérifiée',
      it: 'Email non ancora verificata',
      'pt-br': 'E-mail ainda não verificado',
    },
    phone: {
      de: 'Telefonnummer noch nicht bestätigt',
      en: 'Phone not verified yet',
      es: 'Teléfono aún sin verificar',
      fr: 'Téléphone pas encore vérifié',
      it: 'Telefono non ancora verificato',
      'pt-br': 'Telefone ainda não verificado',
    },
  }),
  verified: {
    de: 'Bestätigt',
    en: 'Verified',
    es: 'Verificado',
    fr: 'Vérifié',
    it: 'Verificato',
    'pt-br': 'Verificado',
  },
  verifiedTitle: verifiedContactWords({
    email: {
      de: 'E-Mail-Adresse bestätigt',
      en: 'Email verified',
      es: 'Correo verificado',
      fr: 'Adresse e-mail vérifiée',
      it: 'Email verificata',
      'pt-br': 'E-mail verificado',
    },
    phone: {
      de: 'Telefonnummer bestätigt',
      en: 'Phone verified',
      es: 'Teléfono verificado',
      fr: 'Téléphone vérifié',
      it: 'Telefono verificato',
      'pt-br': 'Telefone verificado',
    },
  }),
  wholeOrganization: WHOLE_ORGANIZATION,
}

/** What the features of a customer organization add to a screen: the platform's team has none of it. */
const CUSTOMER_FEATURES = new Set<Feature>([
  'company',
  'invite_workspace_choice',
  'workspaces',
])

// The page that lists them says its own words: `TEAM_COPY`.
const {
  description: _pageDescription,
  pending: _pendingTab,
  tabs: _tabs,
  title: _pageTitle,
  ...MEMBERS_LIST_COPY
} = MEMBERS_COPY

/** What a role is, said where a person of the team gets one: its roles are a tab of the same page. */
const TEAM_ROLE_TOOLTIP: Copy = {
  de: 'Eine Rolle ist eine Gruppe von Berechtigungen: Jedes Mitglied hat eine Rolle und darf genau das, was sie erlaubt. Rollen werden unter Team › Rollen verwaltet.',
  en: 'A role is a set of permissions: each member holds one, and may do exactly what it grants. Roles are managed under Team › Roles.',
  es: 'Un rol es un conjunto de permisos: cada miembro tiene uno y puede hacer exactamente lo que concede. Los roles se gestionan en Equipo › Roles.',
  fr: 'Un rôle est un ensemble d’autorisations : chaque membre en a un et peut faire exactement ce qu’il permet. Les rôles se gèrent dans Équipe › Rôles.',
  it: 'Un ruolo è un insieme di permessi: ogni membro ne ha uno e può fare esattamente ciò che consente. I ruoli si gestiscono in Team › Ruoli.',
  'pt-br':
    'Um papel é um conjunto de permissões: cada membro tem um e pode fazer exatamente o que ele concede. Os papéis ficam em Equipe › Papéis.',
}

/** The words of a team where the customers are organizations: the ones a team reads without them. */
function teamWords(words: CopyTree, features: Features | undefined): CopyTree {
  const teamFeatures = [
    ...(features ?? []),
  ].filter((feature) => !CUSTOMER_FEATURES.has(feature))

  return {
    ...(features ? copyFor(words, new Set(teamFeatures)) : words),
    roleTooltip: TEAM_ROLE_TOOLTIP,
  }
}

/** The team: the people who run the product, from the platform organization. */
const TEAM_COPY: CopyTree = {
  description: {
    de: 'Die Personen, die das Produkt betreiben, und die Rollen, die sie haben können.',
    en: 'The people who run the product, and the roles they may hold.',
    es: 'Las personas que operan el producto y los roles que pueden tener.',
    fr: 'Les personnes qui gèrent le produit et les rôles qu’elles peuvent avoir.',
    it: 'Le persone che gestiscono il prodotto e i ruoli che possono avere.',
    'pt-br': 'As pessoas que operam o produto e os papéis que podem ter.',
  },
  invitations: {
    de: 'Einladungen',
    en: 'Invitations',
    es: 'Invitaciones',
    fr: 'Invitations',
    it: 'Inviti',
    'pt-br': 'Convites',
  },
  members: {
    de: 'Team',
    en: 'Team',
    es: 'Equipo',
    fr: 'Équipe',
    it: 'Team',
    'pt-br': 'Equipe',
  },
  roles: {
    de: 'Rollen',
    en: 'Roles',
    es: 'Roles',
    fr: 'Rôles',
    it: 'Ruoli',
    'pt-br': 'Papéis',
  },
  tabs: {
    de: 'Team, Einladungen und Rollen',
    en: 'Team, invitations and roles',
    es: 'Equipo, invitaciones y roles',
    fr: 'Équipe, invitations et rôles',
    it: 'Team, inviti e ruoli',
    'pt-br': 'Equipe, convites e papéis',
  },
  title: {
    de: 'Team',
    en: 'Team',
    es: 'Equipo',
    fr: 'Équipe',
    it: 'Team',
    'pt-br': 'Equipe',
  },
}

/** The customers: the people of every customer organization. */
const CUSTOMERS_COPY: CopyTree = {
  description: {
    de: 'Die Personen der Kundenorganisationen und die Rollen, die sie haben können.',
    en: 'The people of the customer organizations, and the roles they may hold.',
    es: 'Las personas de las organizaciones cliente y los roles que pueden tener.',
    fr: 'Les personnes des organisations clientes et les rôles qu’elles peuvent avoir.',
    it: 'Le persone delle organizzazioni clienti e i ruoli che possono avere.',
    'pt-br': 'As pessoas das organizações clientes e os papéis que podem ter.',
  },
  roles: {
    de: 'Rollen',
    en: 'Roles',
    es: 'Roles',
    fr: 'Rôles',
    it: 'Ruoli',
    'pt-br': 'Papéis',
  },
  tabs: {
    de: 'Personen und Rollen',
    en: 'People and roles',
    es: 'Personas y roles',
    fr: 'Personnes et rôles',
    it: 'Persone e ruoli',
    'pt-br': 'Pessoas e papéis',
  },
  title: {
    de: 'Kunden',
    en: 'Customers',
    es: 'Clientes',
    fr: 'Clients',
    it: 'Clienti',
    'pt-br': 'Clientes',
  },
  users: {
    de: 'Benutzer',
    en: 'Users',
    es: 'Usuarios',
    fr: 'Utilisateurs',
    it: 'Utenti',
    'pt-br': 'Usuários',
  },
}

/** The roles of the team and of the customers: the lists, a role's form, deleting one. */
const PLATFORM_ROLES_COPY: CopyTree = {
  builtIn: {
    de: 'Integriert',
    en: 'Built-in',
    es: 'Del producto',
    fr: 'Intégré',
    it: 'Integrato',
    'pt-br': 'Do produto',
  },
  cancel: CANCEL,
  create: {
    de: 'Rolle erstellen',
    en: 'Create role',
    es: 'Crear rol',
    fr: 'Créer le rôle',
    it: 'Crea ruolo',
    'pt-br': 'Criar papel',
  },
  custom: {
    de: 'Benutzerdefiniert',
    en: 'Custom',
    es: 'Propio',
    fr: 'Personnalisé',
    it: 'Personalizzato',
    'pt-br': 'Próprio',
  },
  delete: DELETE,
  deleteDescription: {
    de: 'Niemand hat sie und keine Einladung bietet sie an. Sonst ändert sich also nichts.',
    en: 'Nobody holds it and no invitation offers it, so nothing else changes.',
    es: 'Nadie lo tiene y ninguna invitación lo ofrece, así que nada más cambia.',
    fr: 'Personne ne l’a et aucune invitation ne le propose : rien d’autre ne change.',
    it: 'Nessuno lo ha e nessun invito lo offre, quindi non cambia altro.',
    'pt-br': 'Ninguém o tem e nenhum convite o oferece, então nada mais muda.',
  },
  deleted: {
    de: 'Die Rolle {name} wurde gelöscht',
    en: 'The role {name} was deleted',
    es: 'El rol {name} se eliminó',
    fr: 'Le rôle {name} a été supprimé',
    it: 'Il ruolo {name} è stato eliminato',
    'pt-br': 'O papel {name} foi excluído',
  },
  deleteTitle: {
    de: 'Rolle {name} löschen?',
    en: 'Delete the role {name}?',
    es: '¿Eliminar el rol {name}?',
    fr: 'Supprimer le rôle {name} ?',
    it: 'Eliminare il ruolo {name}?',
    'pt-br': 'Excluir o papel {name}?',
  },
  descriptionHint: {
    de: 'Optional, bis zu 280 Zeichen: Das hilft allen, die eine Rolle für jemanden auswählen.',
    en: 'Optional, up to 280 characters: it helps whoever picks a role for someone.',
    es: 'Opcional, hasta 280 caracteres: ayuda a quien elige un rol para alguien.',
    fr: 'Facultatif, jusqu’à 280 caractères : cela aide à choisir un rôle pour quelqu’un.',
    it: 'Facoltativo, fino a 280 caratteri: aiuta chi sceglie un ruolo per qualcuno.',
    'pt-br':
      'Opcional, até 280 caracteres: ajuda quem escolhe um papel para alguém.',
  },
  descriptionInEveryLanguage: DESCRIPTION_IN_EVERY_LANGUAGE,
  descriptionLabel: {
    de: 'Wofür sie gedacht ist',
    en: 'What it is for',
    es: 'Para qué sirve',
    fr: 'À quoi il sert',
    it: 'A cosa serve',
    'pt-br': 'Para que serve',
  },
  descriptionPlaceholder: {
    de: 'z. B. Betreut Kunden und sieht die Buchungen ein.',
    en: 'e.g. Answers customers and reads the bookings.',
    es: 'p. ej. Atiende a los clientes y consulta las reservas.',
    fr: 'Ex. : Répond aux clients et consulte les réservations.',
    it: 'Es.: Risponde ai clienti e consulta le prenotazioni.',
    'pt-br': 'Ex.: Atende os clientes e consulta as reservas.',
  },
  descriptionTooLong: {
    de: 'Verwenden Sie weniger als 280 Zeichen.',
    en: 'Keep it under 280 characters.',
    es: 'Mantenlo por debajo de 280 caracteres.',
    fr: 'Utilisez moins de 280 caractères.',
    it: 'Usa meno di 280 caratteri.',
    'pt-br': 'Use menos de 280 caracteres.',
  },
  detailTitle: {
    de: 'Rolle',
    en: 'Role',
    es: 'Rol',
    fr: 'Rôle',
    it: 'Ruolo',
    'pt-br': 'Papel',
  },
  edit: {
    de: 'Bearbeiten',
    en: 'Edit',
    es: 'Editar',
    fr: 'Modifier',
    it: 'Modifica',
    'pt-br': 'Editar',
  },
  editTitle: {
    de: 'Rolle bearbeiten',
    en: 'Edit role',
    es: 'Editar rol',
    fr: 'Modifier le rôle',
    it: 'Modifica ruolo',
    'pt-br': 'Editar papel',
  },
  exclusive: {
    de: 'Exklusiv',
    en: 'Exclusive',
    es: 'Exclusivo',
    fr: 'Exclusif',
    it: 'Esclusivo',
    'pt-br': 'Exclusivo',
  },
  exclusiveDescription: {
    de: 'Gilt in einer Organisation',
    en: 'Holds in one organization',
    es: 'Vale para una organización',
    fr: 'Valable dans une organisation',
    it: 'Vale in una organizzazione',
    'pt-br': 'Vale para uma organização',
  },
  exclusiveRole: {
    de: 'Exklusive Rolle',
    en: 'Exclusive role',
    es: 'Rol exclusivo',
    fr: 'Rôle exclusif',
    it: 'Ruolo esclusivo',
    'pt-br': 'Papel exclusivo',
  },
  filterLabel: ROLE,
  kindLabel: {
    de: 'Art',
    en: 'Kind',
    es: 'Tipo',
    fr: 'Type',
    it: 'Tipo',
    'pt-br': 'Tipo',
  },
  languages: ROLE_LANGUAGES,
  name: NAME,
  nameHint: {
    de: 'Bis zu 80 Zeichen, ohne den Namen einer anderen Rolle zu wiederholen.',
    en: 'Up to 80 characters, and no other role with the same name.',
    es: 'Hasta 80 caracteres, y ningún otro rol con el mismo nombre.',
    fr: 'Jusqu’à 80 caractères, sans reprendre le nom d’un autre rôle.',
    it: 'Fino a 80 caratteri, senza ripetere il nome di un altro ruolo.',
    'pt-br': 'Até 80 caracteres, sem repetir o nome de outro papel.',
  },
  namePlaceholder: {
    de: 'z. B. Kundenservice',
    en: 'e.g. Support',
    es: 'p. ej. Soporte',
    fr: 'Ex. : Service client',
    it: 'Es.: Assistenza',
    'pt-br': 'Ex.: Atendimento',
  },
  nameRequired: NAME_REQUIRED,
  new: {
    de: 'Neue Rolle',
    en: 'New role',
    es: 'Nuevo rol',
    fr: 'Nouveau rôle',
    it: 'Nuovo ruolo',
    'pt-br': 'Novo papel',
  },
  notSaved: {
    de: 'Die Rolle wurde nicht gespeichert',
    en: 'The role was not saved',
    es: 'El rol no se guardó',
    fr: 'Le rôle n’a pas été enregistré',
    it: 'Il ruolo non è stato salvato',
    'pt-br': 'O papel não foi salvo',
  },
  organization: {
    de: 'Organisation',
    en: 'Organization',
    es: 'Organización',
    fr: 'Organisation',
    it: 'Organizzazione',
    'pt-br': 'Organização',
  },
  organizationPlaceholder: {
    de: 'Organisation auswählen',
    en: 'Choose the organization',
    es: 'Elige la organización',
    fr: 'Choisissez l’organisation',
    it: 'Scegli l’organizzazione',
    'pt-br': 'Escolha a organização',
  },
  organizationRequired: {
    de: 'Wählen Sie die Organisation, in der die Rolle gilt.',
    en: 'Choose the organization the role holds in.',
    es: 'Elige la organización donde vale el rol.',
    fr: 'Choisissez l’organisation où le rôle est valable.',
    it: 'Scegli l’organizzazione in cui vale il ruolo.',
    'pt-br': 'Escolha a organização onde o papel vale.',
  },
  permissionCount: {
    de: '{count, plural, =0 {Keine Berechtigung} one {# Berechtigung} other {# Berechtigungen}}',
    en: '{count, plural, =0 {No permission} one {# permission} other {# permissions}}',
    es: '{count, plural, =0 {Ningún permiso} one {# permiso} other {# permisos}}',
    fr: '{count, plural, =0 {Aucune autorisation} one {# autorisation} other {# autorisations}}',
    it: '{count, plural, =0 {Nessun permesso} one {# permesso} other {# permessi}}',
    'pt-br':
      '{count, plural, =0 {Nenhuma permissão} one {# permissão} other {# permissões}}',
  },
  permissions: {
    de: 'Berechtigungen',
    en: 'Permissions',
    es: 'Permisos',
    fr: 'Autorisations',
    it: 'Permessi',
    'pt-br': 'Permissões',
  },
  permissionsHint: {
    de: 'Was eine Person mit dieser Rolle tun darf.',
    en: 'What a person holding this role may do.',
    es: 'Lo que puede hacer una persona con este rol.',
    fr: 'Ce qu’une personne ayant ce rôle peut faire.',
    it: 'Cosa può fare una persona con questo ruolo.',
    'pt-br': 'O que uma pessoa com este papel pode fazer.',
  },
  save: SAVE,
  saved: {
    de: 'Die Rolle {name} wurde gespeichert',
    en: 'The role {name} was saved',
    es: 'El rol {name} se guardó',
    fr: 'Le rôle {name} a été enregistré',
    it: 'Il ruolo {name} è stato salvato',
    'pt-br': 'O papel {name} foi salvo',
  },
  scope: {
    de: 'Geltungsbereich',
    en: 'Scope',
    es: 'Alcance',
    fr: 'Portée',
    it: 'Ambito',
    'pt-br': 'Escopo',
  },
  search: {
    de: 'Rollen suchen',
    en: 'Search roles',
    es: 'Buscar roles',
    fr: 'Rechercher des rôles',
    it: 'Cerca ruoli',
    'pt-br': 'Pesquisar papéis',
  },
  searchPlaceholder: {
    de: 'Nach Name suchen',
    en: 'Search by name',
    es: 'Buscar por nombre',
    fr: 'Rechercher par nom',
    it: 'Cerca per nome',
    'pt-br': 'Pesquise por nome',
  },
  sheetDescription: {
    de: 'Wer diese Rolle hat, erhält die Änderung mit der nächsten Anfrage.',
    en: 'Whoever holds it gets the change on their next request.',
    es: 'Quien lo tiene recibe el cambio en su próxima solicitud.',
    fr: 'Les personnes ayant ce rôle reçoivent le changement dès leur prochaine requête.',
    it: 'Chi ha questo ruolo riceve la modifica alla prossima richiesta.',
    'pt-br': 'Quem tem este papel recebe a mudança na próxima requisição.',
  },
  standard: {
    de: 'Standard',
    en: 'Standard',
    es: 'Estándar',
    fr: 'Standard',
    it: 'Standard',
    'pt-br': 'Padrão',
  },
  standardDescription: {
    de: 'Gilt bei allen Kunden',
    en: 'Holds in every customer',
    es: 'Vale para todos los clientes',
    fr: 'Valable chez tous les clients',
    it: 'Vale per tutti i clienti',
    'pt-br': 'Vale para todos os clientes',
  },
  standardRole: {
    de: 'Standardrolle',
    en: 'Standard role',
    es: 'Rol estándar',
    fr: 'Rôle standard',
    it: 'Ruolo standard',
    'pt-br': 'Papel padrão',
  },
}

/** The backoffice where the roles belong to the person: the people, the team and its roles. */
const PEOPLE_BACKOFFICE_COPY: CopyTree = {
  invitations: INVITATIONS_COPY,
  members: MEMBERS_COPY,
  people: PEOPLE_COPY,
  permissions: PERMISSIONS_COPY,
  roles: ROLES_COPY,
  shippedPermissions: shippedPermissionsTree(),
}

export const BACKOFFICE_COPY: CopyTree = {
  customers: CUSTOMERS_COPY,
  organizations: PLATFORM_ORGANIZATIONS_COPY,
  people: PEOPLE_COPY,
  // The role editor lists the permissions by group: the backoffice says their words.
  permissions: PERMISSIONS_COPY,
  roles: PLATFORM_ROLES_COPY,
  shippedPermissions: shippedPermissionsTree(),
  team: TEAM_COPY,
}

/** The auth flows' examples of a format: what each placeholder shows. */
const AUTH_EMAIL_PLACEHOLDER: Copy = wordsWith(
  'company',
  {
    de: 'ana@firma.de',
    en: 'ana@company.com',
    es: 'ana@empresa.com',
    fr: 'ana@entreprise.fr',
    it: 'ana@azienda.it',
    'pt-br': 'ana@empresa.com.br',
  },
  {
    de: 'ana@mail.de',
    en: 'ana@email.com',
    es: 'ana@correo.com',
    fr: 'ana@mail.fr',
    it: 'ana@posta.it',
    'pt-br': 'ana@email.com.br',
  },
)

const AUTH_PASSWORD_PLACEHOLDER: Copy = {
  de: '••••••••••',
  en: '••••••••••',
  es: '••••••••••',
  fr: '••••••••••',
  it: '••••••••••',
  'pt-br': '••••••••••',
}

const AUTH_CODE_PLACEHOLDER: Copy = {
  de: '000000',
  en: '000000',
  es: '000000',
  fr: '000000',
  it: '000000',
  'pt-br': '000000',
}

export const SIGN_IN_AGAIN: Copy = {
  de: 'Erneut anmelden',
  en: 'Sign in again',
  es: 'Volver a iniciar sesión',
  fr: 'Se reconnecter',
  it: 'Accedi di nuovo',
  'pt-br': 'Entrar de novo',
}

/** The code a step waits for ran out before it was entered. */
export const CODE_EXPIRED: Copy = {
  de: 'Dieser Code ist abgelaufen. Fordern Sie einen neuen an.',
  en: 'This code has expired. Request a new one.',
  es: 'Este código ha caducado. Solicita uno nuevo.',
  fr: 'Ce code a expiré. Demandez-en un nouveau.',
  it: 'Questo codice è scaduto. Richiedine uno nuovo.',
  'pt-br': 'Este código expirou. Peça um novo.',
}

/** A forgotten password: the address, then the code with the new password. */
const RESET_COPY: CopyTree = wordsWith('sign_in_password', {
  backToSignIn: {
    de: 'Zurück zur Anmeldung',
    en: 'Back to sign in',
    es: 'Volver a iniciar sesión',
    fr: 'Retour à la connexion',
    it: 'Torna all’accesso',
    'pt-br': 'Voltar para a entrada',
  },
  changeEmail: wordsWithout('phone_proof', CHANGE_EMAIL),
  changeIdentifier: wordsWith('phone_proof', CHANGE_IDENTIFIER),
  code: CODE_LABEL,
  codeHint: CODE_HINT,
  codeInvalid: CODE_INVALID,
  codePlaceholder: AUTH_CODE_PLACEHOLDER,
  confirmation: {
    de: 'Neues Passwort wiederholen',
    en: 'Repeat the new password',
    es: 'Repite la nueva contraseña',
    fr: 'Répétez le nouveau mot de passe',
    it: 'Ripeti la nuova password',
    'pt-br': 'Repita a nova senha',
  },
  confirmationHint: {
    de: 'Geben Sie dasselbe neue Passwort noch einmal ein, um sicherzugehen, dass es das gewünschte ist.',
    en: 'Type the same new password again, to be sure it is the one you meant.',
    es: 'Escribe de nuevo la misma contraseña, para estar seguro de que es la que querías.',
    fr: 'Saisissez à nouveau le même mot de passe, pour vous assurer que c’est bien celui que vous vouliez.',
    it: 'Scrivi di nuovo la stessa password, per avere la certezza che sia quella che volevi.',
    'pt-br':
      'Digite a mesma nova senha de novo, para garantir que é a que você quis.',
  },
  confirmationPlaceholder: AUTH_PASSWORD_PLACEHOLDER,
  description: RESET_DESCRIPTION,
  email: wordsWithout('phone_proof', EMAIL),
  emailInvalid: wordsWithout('phone_proof', {
    de: 'Geben Sie eine gültige E-Mail-Adresse ein.',
    en: 'Enter a valid email address.',
    es: 'Introduce un correo electrónico válido.',
    fr: 'Saisissez une adresse e-mail valide.',
    it: 'Inserisci un indirizzo email valido.',
    'pt-br': 'Informe um e-mail válido.',
  }),
  emailPlaceholder: wordsWithout('phone_proof', AUTH_EMAIL_PLACEHOLDER),
  mismatch: {
    de: 'Die beiden Passwörter stimmen nicht überein.',
    en: 'The two passwords are not the same.',
    es: 'Las dos contraseñas no coinciden.',
    fr: 'Les deux mots de passe ne sont pas identiques.',
    it: 'Le due password non coincidono.',
    'pt-br': 'As duas senhas não são iguais.',
  },
  password: {
    de: 'Neues Passwort',
    en: 'New password',
    es: 'Nueva contraseña',
    fr: 'Nouveau mot de passe',
    it: 'Nuova password',
    'pt-br': 'Nova senha',
  },
  passwordHint: PASSWORD_HINT,
  passwordPlaceholder: AUTH_PASSWORD_PLACEHOLDER,
  resend: RESEND_CODE,
  resendIn: RESEND_CODE_IN,
  resent: {
    de: 'Ein neuer Code ist unterwegs',
    en: 'A new code is on its way',
    es: 'Un código nuevo va en camino',
    fr: 'Un nouveau code est en route',
    it: 'Un nuovo codice è in arrivo',
    'pt-br': 'Um novo código está a caminho',
  },
  send: {
    de: 'Code senden',
    en: 'Send code',
    es: 'Enviar código',
    fr: 'Envoyer le code',
    it: 'Invia il codice',
    'pt-br': 'Enviar código',
  },
  sent: identifierWords({
    de: 'Wenn {email} ein Konto hat, ist der Code unterwegs. Er beendet alle anderen Sitzungen.',
    en: 'If {email} has an account, a code is on its way. It signs out every other session.',
    es: 'Si {email} tiene una cuenta, el código ya va en camino. Cierra todas las demás sesiones.',
    fr: 'Si {email} a un compte, le code est en route. Il ferme toutes les autres sessions.',
    it: 'Se {email} ha un account, il codice è in arrivo. Chiude tutte le altre sessioni.',
    'pt-br':
      'Se {email} tiver uma conta, o código já está a caminho. Ele encerra todas as outras sessões.',
  }),
  submit: {
    de: 'Passwort ändern und anmelden',
    en: 'Change password and sign in',
    es: 'Cambiar contraseña e iniciar sesión',
    fr: 'Modifier le mot de passe et se connecter',
    it: 'Modifica la password e accedi',
    'pt-br': 'Alterar senha e entrar',
  },
  title: {
    de: 'Passwort vergessen?',
    en: 'Forgot your password?',
    es: '¿Olvidaste tu contraseña?',
    fr: 'Mot de passe oublié ?',
    it: 'Hai dimenticato la password?',
    'pt-br': 'Esqueceu sua senha?',
  },
})

/** Where to act, for a person in more than one organization. */
const ORGANIZATION_CHOICE_COPY: CopyTree = wordsWith('company', {
  description: {
    de: 'Sie gehören zu mehr als einer. Über das Seitenmenü können Sie später wechseln.',
    en: 'You belong to more than one. You can switch later from the side menu.',
    es: 'Perteneces a más de una. Puedes cambiar después desde el menú lateral.',
    fr: 'Vous faites partie de plusieurs organisations. Vous pourrez en changer plus tard dans le menu latéral.',
    it: 'Fai parte di più di una. Potrai cambiare in seguito dal menu laterale.',
    'pt-br':
      'Você faz parte de mais de uma. Dá para trocar depois pelo menu lateral.',
  },
  empty: {
    de: 'Keine Organisation zur Auswahl',
    en: 'No organization to choose',
    es: 'Ninguna organización para elegir',
    fr: 'Aucune organisation à choisir',
    it: 'Nessuna organizzazione da scegliere',
    'pt-br': 'Nenhuma organização para escolher',
  },
  emptyDescription: {
    de: 'Beginnen Sie erneut in der Anwendung, bei der Sie sich anmelden wollten.',
    en: 'Start again from the application you were signing in to.',
    es: 'Empieza de nuevo desde la aplicación en la que entrabas.',
    fr: 'Recommencez depuis l’application à laquelle vous vouliez vous connecter.',
    it: 'Ricomincia dall’applicazione a cui volevi accedere.',
    'pt-br': 'Comece de novo pelo aplicativo em que você estava entrando.',
  },
  loadingMore: {
    de: 'Weitere Organisationen werden geladen…',
    en: 'Loading more organizations…',
    es: 'Cargando más organizaciones…',
    fr: 'Chargement d’autres organisations…',
    it: 'Caricamento di altre organizzazioni…',
    'pt-br': 'Carregando mais organizações…',
  },
  loadMore: {
    de: 'Weitere Organisationen laden',
    en: 'Load more organizations',
    es: 'Cargar más organizaciones',
    fr: 'Charger plus d’organisations',
    it: 'Carica altre organizzazioni',
    'pt-br': 'Carregar mais organizações',
  },
  moreFailed: {
    de: 'Weitere Organisationen konnten nicht geladen werden.',
    en: 'More organizations could not be loaded.',
    es: 'No se pudieron cargar más organizaciones.',
    fr: 'Impossible de charger plus d’organisations.',
    it: 'Non è stato possibile caricare altre organizzazioni.',
    'pt-br': 'Não foi possível carregar mais organizações.',
  },
  open: {
    de: 'Öffnen',
    en: 'Open',
    es: 'Abrir',
    fr: 'Ouvrir',
    it: 'Apri',
    'pt-br': 'Abrir',
  },
  openOf: {
    de: '{name} öffnen',
    en: 'Open {name}',
    es: 'Abrir {name}',
    fr: 'Ouvrir {name}',
    it: 'Apri {name}',
    'pt-br': 'Abrir {name}',
  },
  signInAgain: SIGN_IN_AGAIN,
  title: {
    de: 'Organisation auswählen',
    en: 'Choose an organization',
    es: 'Elige una organización',
    fr: 'Choisissez une organisation',
    it: 'Scegli un’organizzazione',
    'pt-br': 'Escolha uma organização',
  },
  unavailable: {
    de: 'Diese Anmeldung kann nicht mehr fortgesetzt werden',
    en: 'This sign-in can no longer go on',
    es: 'Este inicio de sesión ya no puede seguir',
    fr: 'Cette connexion ne peut plus continuer',
    it: 'Questo accesso non può più continuare',
    'pt-br': 'Esta entrada não pode mais continuar',
  },
})

/** The screen behind an invitation link. */
const INVITATION_SCREEN_COPY: CopyTree = {
  as: {
    de: 'Beitritt als',
    en: 'Joining as',
    es: 'Te unes como',
    fr: 'Vous rejoignez en tant que',
    it: 'Entri come',
    'pt-br': 'Entrando como',
  },
  code: wordsWith('invitation_code', CODE_LABEL),
  codeInvalid: wordsWith('invitation_code', CODE_INVALID),
  codePlaceholder: wordsWith('invitation_code', AUTH_CODE_PLACEHOLDER),
  codeSent: wordsWith(
    'invitation_code',
    identifierWords({
      de: 'Ein Code ist unterwegs an {email}.',
      en: 'A code is on its way to {email}.',
      es: 'Un código va en camino a {email}.',
      fr: 'Un code est en route vers {email}.',
      it: 'Un codice è in arrivo a {email}.',
      'pt-br': 'Um código está a caminho de {email}.',
    }),
  ),
  continue: {
    de: 'Einladung annehmen',
    en: 'Accept the invitation',
    es: 'Aceptar la invitación',
    fr: 'Accepter l’invitation',
    it: 'Accetta l’invito',
    'pt-br': 'Aceitar o convite',
  },
  // The step after the form creates it, where the link proved less than the account needs.
  create: wordsWhen(
    (features) =>
      features.has('account_form') &&
      (features.has('invite_to_email') && features.has('invite_to_phone')
        ? !(features.has('phone_required') && features.has('invitation_email'))
        : !features.has('invitation_email') &&
          !(features.has('phone_required') && features.has('invite_to_email'))),
    {
      de: 'Konto erstellen und beitreten',
      en: 'Create account and join',
      es: 'Crear cuenta y unirme',
      fr: 'Créer le compte et rejoindre',
      it: 'Crea l’account ed entra',
      'pt-br': 'Criar conta e entrar',
    },
  ),
  description: {
    de: 'Sehen Sie sich an, was sie bietet, bevor Sie beitreten.',
    en: 'Check what it offers before you join.',
    es: 'Revisa lo que ofrece antes de unirte.',
    fr: 'Vérifiez ce qu’elle propose avant de rejoindre.',
    it: 'Controlla cosa offre prima di entrare.',
    'pt-br': 'Confira o que ele oferece antes de entrar.',
  },
  expires: {
    de: 'Läuft ab:',
    en: 'Expires:',
    es: 'Vence:',
    fr: 'Expiration :',
    it: 'Scadenza:',
    'pt-br': 'Expira:',
  },
  haveAccount: wordsWith('account_form', {
    de: 'Ich habe schon ein Konto',
    en: 'I already have an account',
    es: 'Ya tengo una cuenta',
    fr: 'J’ai déjà un compte',
    it: 'Ho già un account',
    'pt-br': 'Já tenho conta',
  }),
  join: wordsWith('account_form', {
    de: 'Beitreten',
    en: 'Join',
    es: 'Unirme',
    fr: 'Rejoindre',
    it: 'Entra',
    'pt-br': 'Entrar',
  }),
  joining: {
    de: 'Sie wurden eingeladen zu',
    en: 'You were invited to',
    es: 'Te invitaron a',
    fr: 'Vous avez reçu une invitation à rejoindre',
    it: 'Hai ricevuto un invito a entrare in',
    'pt-br': 'Você foi convidado para',
  },
  name: wordsWith('account_form', {
    de: 'Ihr Name',
    en: 'Your name',
    es: 'Tu nombre',
    fr: 'Votre nom',
    it: 'Il tuo nome',
    'pt-br': 'Seu nome',
  }),
  nameInvalid: wordsWith('account_form', {
    de: 'Geben Sie Ihren Namen nur mit Buchstaben ein.',
    en: 'Enter your name, using letters only.',
    es: 'Escribe tu nombre usando solo letras.',
    fr: 'Saisissez votre nom en utilisant uniquement des lettres.',
    it: 'Inserisci il tuo nome usando solo lettere.',
    'pt-br': 'Informe seu nome usando apenas letras.',
  }),
  namePlaceholder: wordsWith('account_form', {
    de: 'Ana Ribeiro',
    en: 'Ana Ribeiro',
    es: 'Ana Ribeiro',
    fr: 'Ana Ribeiro',
    it: 'Ana Ribeiro',
    'pt-br': 'Ana Ribeiro',
  }),
  newAccount: wordsWith('account_form', {
    de: 'Neues Konto erstellen',
    en: 'Create a new account',
    es: 'Crear una cuenta nueva',
    fr: 'Créer un compte',
    it: 'Crea un nuovo account',
    'pt-br': 'Criar uma conta',
  }),
  newPassword: wordsWith('sign_in_password', {
    de: 'Passwort wählen',
    en: 'Choose a password',
    es: 'Elige una contraseña',
    fr: 'Choisissez un mot de passe',
    it: 'Scegli una password',
    'pt-br': 'Escolha uma senha',
  }),
  newPasswordPlaceholder: wordsWith(
    'sign_in_password',
    AUTH_PASSWORD_PLACEHOLDER,
  ),
  noToken: {
    de: 'Öffnen Sie den Link aus der Einladungs-E-Mail.',
    en: 'Open the link from the invitation email.',
    es: 'Abre el enlace del correo de invitación.',
    fr: 'Ouvrez le lien de l’e-mail d’invitation.',
    it: 'Apri il link dell’email di invito.',
    'pt-br': 'Abra o link do e-mail do convite.',
  },
  password: wordsWith('sign_in_password', {
    de: 'Ihr Passwort',
    en: 'Your password',
    es: 'Tu contraseña',
    fr: 'Votre mot de passe',
    it: 'La tua password',
    'pt-br': 'Sua senha',
  }),
  passwordHint: wordsWith('sign_in_password', PASSWORD_HINT),
  passwordPlaceholder: wordsWith('sign_in_password', AUTH_PASSWORD_PLACEHOLDER),
  passwordRequired: wordsWith('sign_in_password', {
    de: 'Geben Sie Ihr Passwort ein.',
    en: 'Enter your password.',
    es: 'Introduce tu contraseña.',
    fr: 'Saisissez votre mot de passe.',
    it: 'Inserisci la tua password.',
    'pt-br': 'Informe sua senha.',
  }),
  proofCode: wordsWith('invite_link', {
    de: 'Bestätigungscode',
    en: 'Confirmation code',
    es: 'Código de confirmación',
    fr: 'Code de confirmation',
    it: 'Codice di conferma',
    'pt-br': 'Código de confirmação',
  }),
  proofDescription: wordsWith('invite_link', {
    de: 'Bestätigen Sie, dass die Einladung für Sie ist. Wir senden einen Code an {contact}.',
    en: 'Confirm the invitation is for you. We send a code to {contact}.',
    es: 'Confirma que la invitación es para ti. Enviamos un código a {contact}.',
    fr: 'Confirmez que l’invitation est pour vous. Nous envoyons un code à {contact}.',
    it: 'Conferma che l’invito è per te. Inviamo un codice a {contact}.',
    'pt-br':
      'Confirme que o convite é para você. Enviamos um código para {contact}.',
  }),
  proofSend: wordsWith('invite_link', {
    de: 'Code senden',
    en: 'Send code',
    es: 'Enviar código',
    fr: 'Envoyer le code',
    it: 'Invia codice',
    'pt-br': 'Enviar código',
  }),
  proofSubmit: wordsWith('invite_link', {
    de: 'Bestätigen',
    en: 'Confirm',
    es: 'Confirmar',
    fr: 'Confirmer',
    it: 'Conferma',
    'pt-br': 'Confirmar',
  }),
  resend: wordsWith('invitation_code', RESEND_CODE),
  resendIn: wordsWith('invitation_code', RESEND_CODE_IN),
  sentTo: {
    de: 'Gesendet an {contact}.',
    en: 'Sent to {contact}.',
    es: 'Enviada a {contact}.',
    fr: 'Envoyée à {contact}.',
    it: 'Inviato a {contact}.',
    'pt-br': 'Enviado para {contact}.',
  },
  team: wordsWithout('company', {
    de: '{brand}-Team',
    en: '{brand} team',
    es: 'Equipo de {brand}',
    fr: 'Équipe {brand}',
    it: 'Team di {brand}',
    'pt-br': 'Equipe {brand}',
  }),
  title: {
    de: 'Sie wurden eingeladen',
    en: 'You were invited',
    es: 'Recibiste una invitación',
    fr: 'Vous avez reçu une invitation',
    it: 'Hai ricevuto un invito',
    'pt-br': 'Você recebeu um convite',
  },
  unavailable: {
    de: 'Diese Einladung kann nicht angenommen werden',
    en: 'This invitation cannot be accepted',
    es: 'Esta invitación no se puede aceptar',
    fr: 'Cette invitation ne peut pas être acceptée',
    it: 'Questo invito non può essere accettato',
    'pt-br': 'Este convite não pode ser aceito',
  },
  useCode: wordsWith('invitation_code', INVITATION_USE_CODE),
  usePassword: wordsWhen(
    (features) =>
      features.has('sign_in_password') && features.has('invitation_code'),
    {
      de: 'Stattdessen mein Passwort verwenden',
      en: 'Use my password instead',
      es: 'Usar mi contraseña',
      fr: 'Utiliser plutôt mon mot de passe',
      it: 'Usa invece la mia password',
      'pt-br': 'Usar minha senha',
    },
  ),
}

export const AUTH_SCREENS_COPY: CopyTree = {
  invitation: INVITATION_SCREEN_COPY,
  organizationChoice: ORGANIZATION_CHOICE_COPY,
  reset: RESET_COPY,
}

/** What every rail has: the home, and the toggle that keeps the rail open. */
const RAIL: CopyTree = {
  collapse: {
    de: 'Menü einklappen',
    en: 'Collapse the menu',
    es: 'Contraer el menú',
    fr: 'Réduire le menu',
    it: 'Comprimi il menu',
    'pt-br': 'Recolher o menu',
  },
  expand: {
    de: 'Menü ausklappen',
    en: 'Expand the menu',
    es: 'Expandir el menú',
    fr: 'Développer le menu',
    it: 'Espandi il menu',
    'pt-br': 'Expandir o menu',
  },
  home: {
    de: 'Startseite',
    en: 'Home',
    es: 'Inicio',
    fr: 'Accueil',
    it: 'Home',
    'pt-br': 'Início',
  },
}

const PLATFORM_GROUP: Copy = {
  de: 'Verwaltung',
  en: 'Management',
  es: 'Gestión',
  fr: 'Gestion',
  it: 'Gestione',
  'pt-br': 'Gestão',
}

const TEAM: Copy = {
  de: 'Team',
  en: 'Team',
  es: 'Equipo',
  fr: 'Équipe',
  it: 'Team',
  'pt-br': 'Equipe',
}

/** The rail's groups and pages, under `app.nav`: the home, then each area its contract carries. */
export function navigationCopy(
  audience: string,
  features?: Features,
): CopyTree {
  const history: CopyTree = hasHistory(audience, features)
    ? {
        history: HISTORY_LABEL,
      }
    : {}

  if (audience === 'console') {
    return {
      nav: {
        ...RAIL,
        ...history,
        invitations: {
          de: 'Einladungen',
          en: 'Invitations',
          es: 'Invitaciones',
          fr: 'Invitations',
          it: 'Inviti',
          'pt-br': 'Convites',
        },
        members: {
          de: 'Mitglieder',
          en: 'Members',
          es: 'Miembros',
          fr: 'Membres',
          it: 'Membri',
          'pt-br': 'Membros',
        },
        organization: {
          de: 'Organisation',
          en: 'Organization',
          es: 'Organización',
          fr: 'Organisation',
          it: 'Organizzazione',
          'pt-br': 'Organização',
        },
        organizationGroup: SETTINGS,
        roles: {
          de: 'Rollen',
          en: 'Roles',
          es: 'Roles',
          fr: 'Rôles',
          it: 'Ruoli',
          'pt-br': 'Papéis',
        },
      },
    }
  }

  if (audience === 'backoffice' && !hasCompany(features)) {
    return {
      nav: {
        ...RAIL,
        ...history,
        people: {
          de: 'Personen',
          en: 'People',
          es: 'Personas',
          fr: 'Personnes',
          it: 'Persone',
          'pt-br': 'Pessoas',
        },
        platformGroup: PLATFORM_GROUP,
        roles: {
          de: 'Rollen',
          en: 'Roles',
          es: 'Roles',
          fr: 'Rôles',
          it: 'Ruoli',
          'pt-br': 'Papéis',
        },
        team: TEAM,
      },
    }
  }

  if (audience === 'backoffice') {
    return {
      nav: {
        ...RAIL,
        customers: {
          de: 'Kunden',
          en: 'Customers',
          es: 'Clientes',
          fr: 'Clients',
          it: 'Clienti',
          'pt-br': 'Clientes',
        },
        ...history,
        organizations: {
          de: 'Organisationen',
          en: 'Organizations',
          es: 'Organizaciones',
          fr: 'Organisations',
          it: 'Organizzazioni',
          'pt-br': 'Organizações',
        },
        platformGroup: PLATFORM_GROUP,
        team: TEAM,
      },
    }
  }

  return {
    nav: RAIL,
  }
}
