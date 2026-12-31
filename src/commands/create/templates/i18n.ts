import type { GeneratedFiles } from '../../../workspace/fs.js'
import {
  LOCALE_NAMES,
  LOCALE_TAGS,
  type SupportedLocale,
} from '../../../workspace/locales.js'
import { camelCase } from '../../../workspace/names.js'
import type { Features } from '../questions/features.js'
import {
  PROFILE_DELETION_COPY,
  PROFILE_PHOTO_COPY,
  PROFILE_SOCIAL_IDENTITIES_COPY,
  STORAGE_COPY,
} from './account-copy.js'
import { HISTORY_COPY, hasHistory } from './audit-copy.js'
import {
  ACCOUNT_EMAIL_COPY,
  ACCOUNT_PHONE_COPY,
  CHANGE_EMAIL,
  CHANGE_IDENTIFIER,
  CODE_HINT,
  CODE_SIGN_IN_DESCRIPTION,
  CODE_TIP,
  CONTACT_EMPTY,
  CONTACT_ERRORS,
  identifierCopy,
  identifierWords,
  PHONE_CHANGED_EMAIL,
  PHONE_COPY,
  PHONE_LABEL,
  PROFILE_CONTACT_COPY,
  PROFILE_PHONE_COPY,
  SIGN_IN_DESCRIPTION,
  SIGN_IN_USE_CODE,
  SIGN_UP_CODE_COPY,
} from './contact-copy.js'
import { hasNotices, NOTIFICATION_COPY } from './notification-copy.js'
import {
  contactWords,
  copyFor,
  INVITED_CONTACTS,
  wordsWhen,
  wordsWith,
  wordsWithout,
} from './web-copy-conditions.js'
import {
  CODE_EXPIRED,
  iamScreensCopy,
  navigationCopy,
  RESEND_CODE,
  RESEND_CODE_IN,
  SHIPPED_ROLES_COPY,
  SIGN_IN_AGAIN,
} from './web-iam-copy.js'

// turystack-proof:pattern-data — this file emits translations and the wiring
// that loads them as source text.

/**
 * One message in every locale the CLI writes, side by side.
 *
 * Kept together rather than in one table per language so a reviewer reads
 * every version of a sentence at once — a translation drifts when its source
 * is in another file.
 */
export type Copy = Record<SupportedLocale, string>

export type CopyTree = {
  [key: string]: Copy | CopyTree
}

/** One locale's messages: what a generated `src/i18n/<locale>/<ns>/index.ts` holds. */
export type MessageTree = {
  [key: string]: string | MessageTree
}

/** The namespaces every web app is born with, besides one per domain. */
export type WebAppKind = 'audience' | 'auth'

function isCopy(value: Copy | CopyTree): value is Copy {
  return typeof value.en === 'string'
}

function project(tree: CopyTree, locale: SupportedLocale): MessageTree {
  return Object.fromEntries(
    Object.entries(tree).map(([key, value]) => {
      const copy = isCopy(value)

      return [
        key,
        copy ? value[locale] : project(value, locale),
      ]
    }),
  )
}

/**
 * `<domain>.not_found`: `createExceptions` gives every module one, whether or
 * not the catalogue lists it, so every domain namespace is born with its
 * words. Generic on purpose — the domain's name is a package name, not a word
 * a reader should see translated by a machine.
 */
const NOT_FOUND: Copy = {
  de: 'Dieses Element existiert nicht mehr.',
  en: 'This item no longer exists.',
  es: 'Este elemento ya no existe.',
  fr: 'Cet élément n’existe plus.',
  it: 'Questo elemento non esiste più.',
  'pt-br': 'Este item não existe mais.',
}

const UNEXPECTED: Copy = {
  de: 'Etwas ist schiefgelaufen. Versuchen Sie es erneut.',
  en: 'Something went wrong. Try again.',
  es: 'Algo salió mal. Inténtalo de nuevo.',
  fr: 'Un problème est survenu. Réessayez.',
  it: 'Qualcosa è andato storto. Riprova.',
  'pt-br': 'Algo deu errado. Tente novamente.',
}

// To whom a provider answered for: it says only that the sign-in found no account.
const NO_ACCOUNT_YET: Copy = {
  de: 'Kein Konto verwendet diese Anmeldung. Melden Sie sich mit dem hinterlegten Kontakt an oder bitten Sie die Verwaltung um Zugang.',
  en: 'No account uses this sign-in. Use the contact on your account, or ask an administrator for access.',
  es: 'Ninguna cuenta usa este acceso. Entra con el contacto registrado o pide acceso a quien administra.',
  fr: 'Aucun compte n’utilise cet accès. Connectez-vous avec le contact enregistré ou demandez un accès à l’administration.',
  it: 'Nessun account usa questo accesso. Accedi con il contatto registrato o chiedi l’accesso a chi amministra.',
  'pt-br':
    'Nenhuma conta usa este acesso. Entre com o contato cadastrado ou peça o acesso a quem administra.',
}

/**
 * The words for every code the `iam` catalogue raises (`iamExceptions` in
 * `domains/iam`), read by `errorText` through `iam.errors.<name>` (ERR-9).
 * The guards' `access.unauthorized` and `access.forbidden` are not here: their
 * prefix is their namespace, `access`. A code added to the catalogue and not
 * here falls back to the API's own message, which is the one place an
 * untranslated text may show.
 */
const IAM_ERRORS: CopyTree = {
  ...CONTACT_ERRORS,
  already_member: {
    de: 'Diese Person gehört bereits zur Organisation.',
    en: 'This person already belongs to the organization.',
    es: 'Esta persona ya forma parte de la organización.',
    fr: 'Cette personne fait déjà partie de l’organisation.',
    it: 'Questa persona fa già parte dell’organizzazione.',
    'pt-br': 'Esta pessoa já faz parte da organização.',
  },
  backoffice_role_outside_platform: {
    de: 'Backoffice-Rollen gehören nur zur Organisation der Plattform.',
    en: 'Backoffice roles belong to the platform organization only.',
    es: 'Los roles de backoffice pertenecen solo a la organización de la plataforma.',
    fr: 'Les rôles du backoffice appartiennent uniquement à l’organisation de la plateforme.',
    it: 'I ruoli del backoffice appartengono solo all’organizzazione della piattaforma.',
    'pt-br':
      'Papéis de backoffice pertencem apenas à organização da plataforma.',
  },
  current_password_incorrect: wordsWith('sign_in_password', {
    de: 'Das aktuelle Passwort ist nicht korrekt.',
    en: 'The current password is not correct.',
    es: 'La contraseña actual no es correcta.',
    fr: 'Le mot de passe actuel est incorrect.',
    it: 'La password attuale non è corretta.',
    'pt-br': 'A senha atual não confere.',
  }),
  default_workspace: {
    de: 'Der Standard-Arbeitsbereich kann nicht gelöscht werden.',
    en: 'The default workspace cannot be deleted.',
    es: 'El espacio de trabajo predeterminado no se puede eliminar.',
    fr: 'L’espace de travail par défaut ne peut pas être supprimé.',
    it: 'Lo spazio di lavoro predefinito non può essere eliminato.',
    'pt-br': 'O espaço de trabalho padrão não pode ser excluído.',
  },
  invalid_code: wordsWith('account_code', {
    de: 'Dieser Code ist ungültig oder abgelaufen. Fordern Sie einen neuen an.',
    en: 'This code is invalid or has expired. Request a new one.',
    es: 'Este código no es válido o ha caducado. Solicita uno nuevo.',
    fr: 'Ce code n’est pas valide ou a expiré. Demandez-en un nouveau.',
    it: 'Questo codice non è valido o è scaduto. Richiedine uno nuovo.',
    'pt-br': 'Este código é inválido ou expirou. Peça um novo.',
  }),
  invitation_closed: {
    de: 'Diese Einladung wurde bereits angenommen oder zurückgezogen.',
    en: 'This invitation was already accepted or revoked.',
    es: 'Esta invitación ya fue aceptada o revocada.',
    fr: 'Cette invitation a déjà été acceptée ou annulée.',
    it: 'Questo invito è già stato accettato o revocato.',
    'pt-br': 'Este convite já foi aceito ou cancelado.',
  },
  invitation_contact_unproved: wordsWith('invite_link', {
    de: 'Bestätigen Sie zuerst den eingeladenen Kontakt mit dem Code.',
    en: 'Confirm the invited contact with the code first.',
    es: 'Confirma primero el contacto invitado con el código.',
    fr: 'Confirmez d’abord le contact invité avec le code.',
    it: 'Conferma prima il contatto invitato con il codice.',
    'pt-br': 'Confirme primeiro o contato convidado com o código.',
  }),
  invitation_not_acceptable: {
    de: 'Diese Einladung kann nicht mehr angenommen werden.',
    en: 'This invitation can no longer be accepted.',
    es: 'Esta invitación ya no se puede aceptar.',
    fr: 'Cette invitation ne peut plus être acceptée.',
    it: 'Questo invito non può più essere accettato.',
    'pt-br': 'Este convite não pode mais ser aceito.',
  },
  invitation_not_found: {
    de: 'Diese Einladung existiert nicht mehr.',
    en: 'This invitation no longer exists.',
    es: 'Esta invitación ya no existe.',
    fr: 'Cette invitation n’existe plus.',
    it: 'Questo invito non esiste più.',
    'pt-br': 'Este convite não existe mais.',
  },
  invitation_pending: contactWords(
    {
      both: {
        de: 'Für diesen Kontakt gibt es bereits eine offene Einladung.',
        en: 'This contact already has a pending invitation.',
        es: 'Este contacto ya tiene una invitación pendiente.',
        fr: 'Ce contact a déjà une invitation en attente.',
        it: 'Questo contatto ha già un invito in sospeso.',
        'pt-br': 'Este contato já tem um convite pendente.',
      },
      email: {
        de: 'Für diese E-Mail-Adresse gibt es bereits eine offene Einladung.',
        en: 'This address already has a pending invitation.',
        es: 'Esta dirección ya tiene una invitación pendiente.',
        fr: 'Cette adresse e-mail a déjà une invitation en attente.',
        it: 'Questa email ha già un invito in sospeso.',
        'pt-br': 'Este e-mail já tem um convite pendente.',
      },
      phone: {
        de: 'Für diese Nummer gibt es bereits eine offene Einladung.',
        en: 'This number already has a pending invitation.',
        es: 'Este número ya tiene una invitación pendiente.',
        fr: 'Ce numéro a déjà une invitation en attente.',
        it: 'Questo numero ha già un invito in sospeso.',
        'pt-br': 'Este número já tem um convite pendente.',
      },
    },
    INVITED_CONTACTS,
  ),
  last_operator: {
    de: 'Das Team braucht mindestens eine Person mit der Operator-Rolle.',
    en: 'The team needs at least one operator.',
    es: 'El equipo necesita al menos un operador.',
    fr: 'L’équipe a besoin d’au moins un opérateur.',
    it: 'Il team ha bisogno di almeno un operatore.',
    'pt-br': 'A equipe precisa de ao menos uma pessoa operadora.',
  },
  last_owner: {
    de: 'Die Organisation braucht mindestens eine Inhaberin oder einen Inhaber.',
    en: 'The organization needs at least one owner.',
    es: 'La organización necesita al menos un propietario.',
    fr: 'L’organisation a besoin d’au moins un propriétaire.',
    it: 'L’organizzazione ha bisogno di almeno un proprietario.',
    'pt-br': 'A organização precisa de ao menos uma pessoa proprietária.',
  },
  last_sign_in_method: wordsWith('sign_in_social', {
    de: 'Das ist Ihre einzige Anmeldemöglichkeit. Richten Sie zuerst eine andere ein.',
    en: 'This is your only way to sign in. Set up another one first.',
    es: 'Es tu única forma de entrar. Configura otra primero.',
    fr: 'C’est votre seul moyen de connexion. Configurez-en un autre d’abord.',
    it: 'È il tuo unico modo per accedere. Configurane prima un altro.',
    'pt-br': 'Esta é sua única forma de entrar. Configure outra antes.',
  }),
  leaves_current_organization: {
    de: 'Sie arbeiten in dieser Organisation: Sie wechseln zur nächsten oder werden abgemeldet, wenn es die einzige war.',
    en: 'You are working in this organization: you will move to your next one, or be signed out if it was your only one.',
    es: 'Estás trabajando en esta organización: pasarás a la siguiente, o saldrás si era la única.',
    fr: 'Vous travaillez dans cette organisation : vous passerez à la suivante, ou votre session sera fermée si c’était la seule.',
    it: 'Stai lavorando in questa organizzazione: passerai alla successiva, o uscirai se era l’unica.',
    'pt-br':
      'Você está nesta organização: vai passar para a próxima, ou sair se era a única.',
  },
  leaves_current_workspace: {
    de: 'Sie arbeiten in diesem Arbeitsbereich: Sie wechseln zur gesamten Organisation.',
    en: 'You are working in this workspace: you will move to the whole organization.',
    es: 'Estás trabajando en este espacio: pasarás a toda la organización.',
    fr: 'Vous travaillez dans cet espace de travail : vous passerez à toute l’organisation.',
    it: 'Stai lavorando in questo spazio di lavoro: passerai all’intera organizzazione.',
    'pt-br':
      'Você está neste espaço de trabalho: vai passar para a organização inteira.',
  },
  membership_not_found: {
    de: 'Diese Person gehört nicht mehr zur Organisation.',
    en: 'This person no longer belongs to the organization.',
    es: 'Esta persona ya no forma parte de la organización.',
    fr: 'Cette personne ne fait plus partie de l’organisation.',
    it: 'Questa persona non fa più parte dell’organizzazione.',
    'pt-br': 'Esta pessoa não faz mais parte da organização.',
  },
  membership_suspended: {
    de: 'Ihr Zugriff auf diese Organisation ist gesperrt. Wenden Sie sich an die Administration.',
    en: 'Your access to this organization is suspended. Ask an administrator.',
    es: 'Tu acceso a esta organización está suspendido. Habla con un administrador.',
    fr: 'Votre accès à cette organisation est suspendu. Contactez un administrateur.',
    it: 'Il tuo accesso a questa organizzazione è sospeso. Contatta un amministratore.',
    'pt-br':
      'Seu acesso a esta organização está suspenso. Fale com um administrador.',
  },
  not_found: NOT_FOUND,
  organization_already_suspended: {
    de: 'Diese Organisation ist bereits gesperrt.',
    en: 'This organization is already suspended.',
    es: 'Esta organización ya está suspendida.',
    fr: 'Cette organisation est déjà suspendue.',
    it: 'Questa organizzazione è già sospesa.',
    'pt-br': 'Esta organização já está suspensa.',
  },
  organization_has_owner: wordsWith('company_invite_only', {
    de: 'Zu dieser Organisation gehört bereits jemand: Weitere Personen lädt sie selbst ein.',
    en: 'Someone already belongs to this organization: it invites its own people from here on.',
    es: 'Esta organización ya tiene miembros: ahora ella misma invita a su gente.',
    fr: 'Cette organisation a déjà des membres : elle invite désormais elle-même.',
    it: 'Questa organizzazione ha già dei membri: ora invita da sé le sue persone.',
    'pt-br':
      'Esta organização já tem membros: daqui em diante, ela mesma convida as pessoas.',
  }),
  organization_name_required: {
    de: 'Geben Sie den Namen Ihrer Organisation ein.',
    en: 'Enter the name of your organization.',
    es: 'Escribe el nombre de tu organización.',
    fr: 'Saisissez le nom de votre organisation.',
    it: 'Inserisci il nome della tua organizzazione.',
    'pt-br': 'Informe o nome da sua organização.',
  },
  organization_not_found: {
    de: 'Diese Organisation existiert nicht mehr.',
    en: 'This organization no longer exists.',
    es: 'Esta organización ya no existe.',
    fr: 'Cette organisation n’existe plus.',
    it: 'Questa organizzazione non esiste più.',
    'pt-br': 'Esta organização não existe mais.',
  },
  organization_not_suspended: {
    de: 'Diese Organisation ist nicht gesperrt.',
    en: 'This organization is not suspended.',
    es: 'Esta organización no está suspendida.',
    fr: 'Cette organisation n’est pas suspendue.',
    it: 'Questa organizzazione non è sospesa.',
    'pt-br': 'Esta organização não está suspensa.',
  },
  organization_outside_client: {
    de: 'Diese Organisation ist über diese Anwendung nicht erreichbar. Nutzen Sie die Konsole.',
    en: 'This organization is not reached through this application. Use the console.',
    es: 'Esta organización no se usa desde esta aplicación. Usa la consola.',
    fr: 'Cette organisation n’est pas accessible depuis cette application. Utilisez la console.',
    it: 'Questa organizzazione non è accessibile da questa applicazione. Usa la console.',
    'pt-br':
      'Esta organização não é acessada por este aplicativo. Use o console.',
  },
  organization_suspended: {
    de: 'Diese Organisation ist gesperrt. Wenden Sie sich an den Support.',
    en: 'This organization is suspended. Contact support.',
    es: 'Esta organización está suspendida. Contacta con soporte.',
    fr: 'Cette organisation est suspendue. Contactez le support.',
    it: 'Questa organizzazione è sospesa. Contatta l’assistenza.',
    'pt-br': 'Esta organização está suspensa. Fale com o suporte.',
  },
  otp_limit_exceeded: {
    de: 'Es wurden zu viele Codes angefordert. Warten Sie einige Minuten und versuchen Sie es erneut.',
    en: 'Too many codes were requested. Wait a few minutes and try again.',
    es: 'Se pidieron demasiados códigos. Espera unos minutos e inténtalo de nuevo.',
    fr: 'Trop de codes ont été demandés. Patientez quelques minutes et réessayez.',
    it: 'Sono stati richiesti troppi codici. Aspetta qualche minuto e riprova.',
    'pt-br': 'Muitos códigos pedidos. Aguarde alguns minutos e tente de novo.',
  },
  out_of_scope: {
    de: 'Sie haben darauf keinen Zugriff.',
    en: 'You do not have access to this.',
    es: 'No tienes acceso a esto.',
    fr: 'Vous n’y avez pas accès.',
    it: 'Non hai accesso a questo contenuto.',
    'pt-br': 'Você não tem acesso a isto.',
  },
  permission_not_grantable: {
    de: 'Eine dieser Berechtigungen kann keiner Rolle der Organisation gegeben werden.',
    en: 'One of these permissions cannot be given to an organization role.',
    es: 'Uno de estos permisos no se puede dar a un rol de la organización.',
    fr: 'L’une de ces autorisations ne peut pas être donnée à un rôle de l’organisation.',
    it: 'Uno di questi permessi non può essere assegnato a un ruolo dell’organizzazione.',
    'pt-br':
      'Uma destas permissões não pode ser dada a um papel da organização.',
  },
  platform_always_active: {
    de: 'Die Organisation der Plattform kann nicht gesperrt werden.',
    en: 'The platform’s own organization cannot be suspended.',
    es: 'La organización de la plataforma no se puede suspender.',
    fr: 'L’organisation de la plateforme ne peut pas être suspendue.',
    it: 'L’organizzazione della piattaforma non può essere sospesa.',
    'pt-br': 'A organização da plataforma não pode ser suspensa.',
  },
  removes_yourself: {
    de: 'Sie entfernen sich selbst: Sie verlieren den Zugriff auf diese Organisation.',
    en: 'You are removing yourself: you will lose access to this organization.',
    es: 'Te estás quitando a ti mismo: perderás el acceso a esta organización.',
    fr: 'Vous vous retirez vous-même : vous perdrez l’accès à cette organisation.',
    it: 'Stai uscendo da questa organizzazione: perderai l’accesso.',
    'pt-br':
      'Você está removendo a si mesmo: perderá o acesso a esta organização.',
  },
  role_above_yours: {
    de: 'Dafür ist eine Rolle nötig, die mindestens so hoch ist wie die betroffene.',
    en: 'This needs a role at least as high as the one involved.',
    es: 'Esto requiere un rol al menos tan alto como el involucrado.',
    fr: 'Cette action exige un rôle au moins aussi élevé que celui concerné.',
    it: 'Serve un ruolo alto almeno quanto quello interessato.',
    'pt-br': 'Isto exige um papel pelo menos tão alto quanto o envolvido.',
  },
  role_already_exists: {
    de: 'Eine Rolle mit diesem Namen gibt es bereits.',
    en: 'A role with this name already exists.',
    es: 'Ya existe un rol con este nombre.',
    fr: 'Un rôle portant ce nom existe déjà.',
    it: 'Esiste già un ruolo con questo nome.',
    'pt-br': 'Já existe um papel com este nome.',
  },
  role_in_use: {
    de: 'Diese Rolle ist noch Personen zugewiesen oder wird in Einladungen angeboten.',
    en: 'This role is still held by people or offered by invitations.',
    es: 'Este rol todavía lo tienen personas o lo ofrecen invitaciones.',
    fr: 'Ce rôle est encore attribué à des personnes ou proposé par des invitations.',
    it: 'Questo ruolo è ancora assegnato a persone o offerto da inviti.',
    'pt-br': 'Este papel ainda é usado por pessoas ou convites.',
  },
  role_not_editable: {
    de: 'Rollen, die das Produkt mitbringt, können nicht geändert werden.',
    en: 'Roles the product ships cannot be changed.',
    es: 'Los roles del producto no se pueden cambiar.',
    fr: 'Les rôles fournis par le produit ne peuvent pas être modifiés.',
    it: 'I ruoli forniti dal prodotto non possono essere modificati.',
    'pt-br': 'Papéis do produto não podem ser alterados.',
  },
  // A 500: the seed is missing, which nothing on the screen can fix.
  role_not_found: UNEXPECTED,
  role_organization_required: {
    de: 'Eine exklusive Rolle gehört zu einer Kundenorganisation: Wählen Sie diese aus.',
    en: 'An exclusive role belongs to one customer organization: choose it.',
    es: 'Un rol exclusivo pertenece a una organización cliente: elígela.',
    fr: 'Un rôle exclusif appartient à une organisation cliente : choisissez-la.',
    it: 'Un ruolo esclusivo appartiene a un’organizzazione cliente: scegli quale.',
    'pt-br':
      'Um papel exclusivo pertence a uma organização cliente: escolha qual.',
  },
  role_unavailable: {
    de: 'Diese Rolle gibt es in dieser Organisation nicht.',
    en: 'This role does not exist in this organization.',
    es: 'Este rol no existe en esta organización.',
    fr: 'Ce rôle n’existe pas dans cette organisation.',
    it: 'Questo ruolo non esiste in questa organizzazione.',
    'pt-br': 'Este papel não existe nesta organização.',
  },
  session_not_found: {
    de: 'Diese Sitzung ist bereits beendet.',
    en: 'This session has already ended.',
    es: 'Esta sesión ya terminó.',
    fr: 'Cette session est déjà terminée.',
    it: 'Questa sessione è già terminata.',
    'pt-br': 'Esta sessão já terminou.',
  },
  sign_up_closed: wordsWhen(
    (features) =>
      features.has('open_sign_up') || features.has('sign_in_social'),
    wordsWith(
      'open_sign_up',
      {
        de: 'Konten werden in der Konsole erstellt, nicht hier.',
        en: 'Accounts are created in the console, not here.',
        es: 'Las cuentas se crean en la consola, no aquí.',
        fr: 'Les comptes se créent dans la console, pas ici.',
        it: 'Gli account si creano nella console, non qui.',
        'pt-br': 'Contas são criadas no console, não aqui.',
      },
      NO_ACCOUNT_YET,
    ),
  ),
  single_workspace_organization: {
    de: 'Diese Organisation arbeitet mit einem einzigen Arbeitsbereich.',
    en: 'This organization works in a single workspace.',
    es: 'Esta organización trabaja con un único espacio de trabajo.',
    fr: 'Cette organisation fonctionne avec un seul espace de travail.',
    it: 'Questa organizzazione lavora con un unico spazio di lavoro.',
    'pt-br': 'Esta organização trabalha com um único espaço de trabalho.',
  },
  slug_taken: {
    de: 'Diese Adresse wird bereits von einer anderen Organisation verwendet.',
    en: 'This address is already used by another organization.',
    es: 'Esta dirección ya la usa otra organización.',
    fr: 'Cette adresse est déjà utilisée par une autre organisation.',
    it: 'Questo indirizzo è già usato da un’altra organizzazione.',
    'pt-br': 'Este endereço já é usado por outra organização.',
  },
  social_identity_not_found: wordsWith('sign_in_social', {
    de: 'Dieses Konto ist nicht mehr verknüpft.',
    en: 'This account is no longer linked.',
    es: 'Esta cuenta ya no está vinculada.',
    fr: 'Ce compte n’est plus associé.',
    it: 'Questo account non è più collegato.',
    'pt-br': 'Esta conta não está mais vinculada.',
  }),
  user_not_found: {
    de: 'Diese Person hat kein Konto mehr.',
    en: 'This person no longer has an account.',
    es: 'Esta persona ya no tiene una cuenta.',
    fr: 'Cette personne n’a plus de compte.',
    it: 'Questa persona non ha più un account.',
    'pt-br': 'Esta pessoa não tem mais uma conta.',
  },
  verification_failed: {
    de: 'Dieser Code ist ungültig oder abgelaufen. Fordern Sie einen neuen an.',
    en: 'This code is invalid or has expired. Request a new one.',
    es: 'Este código no es válido o ha caducado. Solicita uno nuevo.',
    fr: 'Ce code n’est pas valide ou a expiré. Demandez-en un nouveau.',
    it: 'Questo codice non è valido o è scaduto. Richiedine uno nuovo.',
    'pt-br': 'Este código é inválido ou expirou. Peça um novo.',
  },
  workspace_already_exists: {
    de: 'Einen Arbeitsbereich mit diesem Namen gibt es bereits.',
    en: 'A workspace with this name already exists.',
    es: 'Ya existe un espacio de trabajo con este nombre.',
    fr: 'Un espace de travail portant ce nom existe déjà.',
    it: 'Esiste già uno spazio di lavoro con questo nome.',
    'pt-br': 'Já existe um espaço de trabalho com este nome.',
  },
  workspace_not_found: {
    de: 'Dieser Arbeitsbereich existiert nicht mehr.',
    en: 'This workspace no longer exists.',
    es: 'Este espacio de trabajo ya no existe.',
    fr: 'Cet espace de travail n’existe plus.',
    it: 'Questo spazio di lavoro non esiste più.',
    'pt-br': 'Este espaço de trabalho não existe mais.',
  },
}

// The codes only a project with companies answers with.
const COMPANY_ERROR_NAMES: readonly string[] = [
  'backoffice_role_outside_platform',
  'last_owner',
  'leaves_current_organization',
  'membership_not_found',
  'membership_suspended',
  'organization_already_suspended',
  'organization_has_owner',
  'organization_name_required',
  'organization_not_found',
  'organization_not_suspended',
  'organization_outside_client',
  'organization_suspended',
  'platform_always_active',
  'role_organization_required',
  'slug_taken',
]

// The codes only a project whose companies have workspaces answers with.
const WORKSPACE_ERROR_NAMES: readonly string[] = [
  'default_workspace',
  'leaves_current_workspace',
  'single_workspace_organization',
  'workspace_already_exists',
  'workspace_not_found',
]

// What the codes say where the data belongs to the person and nobody has a company.
const PERSON_ERRORS: CopyTree = {
  already_member: {
    de: 'Diese Person gehört bereits zum Team.',
    en: 'This person is already on the team.',
    es: 'Esta persona ya forma parte del equipo.',
    fr: 'Cette personne fait déjà partie de l’équipe.',
    it: 'Questa persona fa già parte del team.',
    'pt-br': 'Esta pessoa já faz parte da equipe.',
  },
  invitation_outside_client: {
    de: 'Diese Einladung gilt für das Team. Nehmen Sie sie im Backoffice an.',
    en: 'This invitation is to the team. Accept it in the backoffice.',
    es: 'Esta invitación es para el equipo. Acéptala en el backoffice.',
    fr: 'Cette invitation concerne l’équipe. Acceptez-la dans le backoffice.',
    it: 'Questo invito è per il team. Accettalo nel backoffice.',
    'pt-br': 'Este convite é para a equipe. Aceite pelo backoffice.',
  },
  member_not_found: {
    de: 'Diese Person gehört nicht mehr zum Team.',
    en: 'This person is no longer on the team.',
    es: 'Esta persona ya no forma parte del equipo.',
    fr: 'Cette personne ne fait plus partie de l’équipe.',
    it: 'Questa persona non fa più parte del team.',
    'pt-br': 'Esta pessoa não faz mais parte da equipe.',
  },
  permission_not_grantable: {
    de: 'Eine dieser Berechtigungen kann keiner Rolle des Teams gegeben werden.',
    en: 'One of these permissions cannot be given to a role of the team.',
    es: 'Uno de estos permisos no se puede dar a un rol del equipo.',
    fr: 'L’une de ces autorisations ne peut pas être donnée à un rôle de l’équipe.',
    it: 'Uno di questi permessi non può essere dato a un ruolo del team.',
    'pt-br': 'Uma destas permissões não pode ser dada a um papel da equipe.',
  },
  removes_yourself: {
    de: 'Sie entfernen sich selbst: Sie verlieren den Zugriff auf das Backoffice.',
    en: 'You are removing yourself: you will lose access to the backoffice.',
    es: 'Te estás quitando a ti mismo: perderás el acceso al backoffice.',
    fr: 'Vous vous retirez vous-même : vous perdrez l’accès au backoffice.',
    it: 'Stai uscendo dal team: perderai l’accesso al backoffice.',
    'pt-br': 'Você está removendo a si mesmo: perderá o acesso ao backoffice.',
  },
  role_unavailable: {
    de: 'Diese Rolle gibt es nicht mehr.',
    en: 'This role no longer exists.',
    es: 'Este rol ya no existe.',
    fr: 'Ce rôle n’existe plus.',
    it: 'Questo ruolo non esiste più.',
    'pt-br': 'Este papel não existe mais.',
  },
  sign_up_closed: wordsWhen(
    (features) =>
      features.has('open_sign_up') || features.has('sign_in_social'),
    wordsWith(
      'open_sign_up',
      {
        de: 'Hier werden keine Konten erstellt: Ins Team kommt man per Einladung.',
        en: 'Accounts are not created here: the team joins by invitation.',
        es: 'Aquí no se crean cuentas: al equipo se entra por invitación.',
        fr: 'Les comptes ne se créent pas ici : on rejoint l’équipe sur invitation.',
        it: 'Qui non si creano account: nel team si entra su invito.',
        'pt-br': 'Contas não são criadas aqui: na equipe se entra por convite.',
      },
      NO_ACCOUNT_YET,
    ),
  ),
}

/** The words of the codes the `iam` domain of a project answers with. */
function iamErrorsOf(features: Features | undefined): CopyTree {
  const company = features?.has('company') ?? true
  const workspaces = features?.has('workspaces') ?? true
  const kept = Object.entries(IAM_ERRORS).filter(
    ([name]) =>
      (company || !COMPANY_ERROR_NAMES.includes(name)) &&
      (workspaces || !WORKSPACE_ERROR_NAMES.includes(name)),
  )

  return copyFor(
    {
      ...Object.fromEntries(kept),
      ...(company ? {} : PERSON_ERRORS),
    },
    features,
  )
}

/**
 * The prefixed codes that mean "you may not": the access guard's and the `iam`
 * catalogue's. A read refused with one of them renders the denied surface
 * instead of an error with a retry (ERR-8), and the reason it shows is the
 * dictionary's entry for the code.
 */
export const PREFIXED_DENIAL_CODES = [
  // The ACL guard's 403: authenticated, without the permission.
  'access.forbidden',
  'iam.backoffice_role_outside_platform',
  'iam.membership_suspended',
  'iam.organization_suspended',
  'iam.out_of_scope',
] as const

/** The ones a project with these features answers; every one, when none are given. */
export function denialCodesOf(
  features?: Features,
): readonly (typeof PREFIXED_DENIAL_CODES)[number][] {
  const errors = iamErrorsOf(features)

  return PREFIXED_DENIAL_CODES.filter((code) => {
    const [module = '', name = ''] = code.split('.')

    return module !== 'iam' || name in errors
  })
}

/**
 * The codes of a record that does not exist: a read refused with one says so,
 * with no retry. The suffix is the catalogue's own.
 */
export function notFoundCodesOf(features?: Features): string[] {
  const codes = Object.keys(iamErrorsOf(features))
    .filter((name) => name.endsWith('_not_found'))
    .map((name) => `iam.${name}`)

  return features === undefined || features.has('audit')
    ? [
        ...codes,
        'audit.audit_event_not_found',
      ].sort()
    : codes.sort()
}

const INVALID_INPUT: Copy = {
  de: 'Einige Angaben sind ungültig. Prüfen Sie sie und versuchen Sie es erneut.',
  en: 'Some of the information is invalid. Check it and try again.',
  es: 'Parte de la información no es válida. Revísala e inténtalo de nuevo.',
  fr: 'Certaines informations ne sont pas valides. Vérifiez-les et réessayez.',
  it: 'Alcune informazioni non sono valide. Controllale e riprova.',
  'pt-br': 'Algumas informações são inválidas. Confira e tente novamente.',
}

/**
 * The category codes. Two sources answer with them: `AppErrorTransform`
 * (`@turystack/nestjs-server`), for a bare Nest `HttpException` — a route
 * that does not exist is `NOT_FOUND` — and for anything that is not an error
 * of ours (`INTERNAL_SERVER_ERROR`); and a category class of
 * `@turystack/exceptions` thrown on its own, which carries its own default
 * code. One of those has no status of its own in the transform:
 * `ValidationError` answers `VALIDATION_ERROR`. One entry per code of either
 * source, no more: no Turystack library throws a category code any more, each
 * answers with its own prefix (`database.*`, `oauth.*`). A code has no prefix
 * to name its namespace, so these live in the app's own: `errorText` reads
 * `BAD_REQUEST` as `app.errors.bad_request`.
 */
const FRAMEWORK_ERRORS = {
  bad_gateway: {
    de: 'Ein Dienst, auf den wir angewiesen sind, hat nicht geantwortet. Versuchen Sie es gleich erneut.',
    en: 'A service we depend on did not answer. Try again in a moment.',
    es: 'Un servicio del que dependemos no respondió. Inténtalo de nuevo en un momento.',
    fr: 'Un service dont nous dépendons n’a pas répondu. Réessayez dans un instant.',
    it: 'Un servizio da cui dipendiamo non ha risposto. Riprova tra poco.',
    'pt-br':
      'Um serviço do qual dependemos não respondeu. Tente novamente em instantes.',
  },
  bad_request: {
    de: 'Diese Anfrage konnte nicht verarbeitet werden. Prüfen Sie Ihre Eingaben und versuchen Sie es erneut.',
    en: 'This request could not be processed. Check what was sent and try again.',
    es: 'No se pudo procesar esta solicitud. Revisa lo que enviaste e inténtalo de nuevo.',
    fr: 'Cette demande n’a pas pu être traitée. Vérifiez ce que vous avez envoyé et réessayez.',
    it: 'Non è stato possibile elaborare questa richiesta. Controlla quanto inviato e riprova.',
    'pt-br':
      'Não foi possível processar esta solicitação. Confira o que foi enviado e tente novamente.',
  },
  conflict: {
    de: 'Das steht im Konflikt mit einer bereits vorgenommenen Änderung. Laden Sie neu und versuchen Sie es erneut.',
    en: 'This conflicts with a change already made. Reload and try again.',
    es: 'Esto entra en conflicto con un cambio ya hecho. Recarga e inténtalo de nuevo.',
    fr: 'Cela entre en conflit avec une modification déjà effectuée. Rechargez et réessayez.',
    it: 'Questo è in conflitto con una modifica già fatta. Ricarica e riprova.',
    'pt-br':
      'Isto conflita com uma alteração já feita. Recarregue e tente novamente.',
  },
  forbidden: {
    de: 'Sie haben darauf keinen Zugriff.',
    en: 'You do not have access to this.',
    es: 'No tienes acceso a esto.',
    fr: 'Vous n’y avez pas accès.',
    it: 'Non hai accesso a questo contenuto.',
    'pt-br': 'Você não tem acesso a isto.',
  },
  gateway_timeout: {
    de: 'Der Dienst hat zu lange für die Antwort gebraucht. Versuchen Sie es erneut.',
    en: 'The service took too long to answer. Try again.',
    es: 'El servicio tardó demasiado en responder. Inténtalo de nuevo.',
    fr: 'Le service a mis trop de temps à répondre. Réessayez.',
    it: 'Il servizio ha impiegato troppo tempo a rispondere. Riprova.',
    'pt-br': 'O serviço demorou demais para responder. Tente novamente.',
  },
  gone: {
    de: 'Das ist nicht mehr verfügbar.',
    en: 'This is no longer available.',
    es: 'Esto ya no está disponible.',
    fr: 'Ce n’est plus disponible.',
    it: 'Non è più disponibile.',
    'pt-br': 'Isto não está mais disponível.',
  },
  internal_server_error: UNEXPECTED,
  method_not_allowed: {
    de: 'Diese Aktion ist hier nicht verfügbar.',
    en: 'This action is not available here.',
    es: 'Esta acción no está disponible aquí.',
    fr: 'Cette action n’est pas disponible ici.',
    it: 'Questa azione non è disponibile qui.',
    'pt-br': 'Esta ação não está disponível aqui.',
  },
  not_acceptable: {
    de: 'Dieser Inhalt kann nicht im gewünschten Format geliefert werden.',
    en: 'This content cannot be delivered in the format asked for.',
    es: 'Este contenido no se puede entregar en el formato pedido.',
    fr: 'Ce contenu ne peut pas être fourni dans le format demandé.',
    it: 'Questo contenuto non può essere fornito nel formato richiesto.',
    'pt-br': 'Este conteúdo não pode ser entregue no formato pedido.',
  },
  not_found: NOT_FOUND,
  not_implemented: {
    de: 'Das ist noch nicht verfügbar.',
    en: 'This is not available yet.',
    es: 'Esto todavía no está disponible.',
    fr: 'Ce n’est pas encore disponible.',
    it: 'Non è ancora disponibile.',
    'pt-br': 'Isto ainda não está disponível.',
  },
  payload_too_large: {
    de: 'Die gesendeten Daten sind zu groß. Senden Sie etwas Kleineres.',
    en: 'What was sent is too large. Send something smaller.',
    es: 'Lo que enviaste es demasiado grande. Envía algo más pequeño.',
    fr: 'Ce que vous avez envoyé est trop volumineux. Envoyez quelque chose de plus petit.',
    it: 'Quanto inviato è troppo grande. Invia qualcosa di più piccolo.',
    'pt-br': 'O que foi enviado é grande demais. Envie algo menor.',
  },
  precondition_failed: {
    de: 'Das hat sich geändert, seit Sie es geladen haben. Laden Sie neu und versuchen Sie es erneut.',
    en: 'This changed since you loaded it. Reload and try again.',
    es: 'Esto cambió desde que lo cargaste. Recarga e inténtalo de nuevo.',
    fr: 'Ceci a changé depuis que vous l’avez chargé. Rechargez et réessayez.',
    it: 'Questo è cambiato da quando lo hai caricato. Ricarica e riprova.',
    'pt-br':
      'Isto mudou desde que você carregou. Recarregue e tente novamente.',
  },
  request_timeout: {
    de: 'Die Anfrage hat zu lange gedauert. Versuchen Sie es erneut.',
    en: 'The request took too long. Try again.',
    es: 'La solicitud tardó demasiado. Inténtalo de nuevo.',
    fr: 'La demande a pris trop de temps. Réessayez.',
    it: 'La richiesta ha impiegato troppo tempo. Riprova.',
    'pt-br': 'A solicitação demorou demais. Tente novamente.',
  },
  service_unavailable: {
    de: 'Der Dienst ist gerade nicht verfügbar. Versuchen Sie es gleich erneut.',
    en: 'The service is unavailable right now. Try again in a moment.',
    es: 'El servicio no está disponible ahora. Inténtalo de nuevo en un momento.',
    fr: 'Le service est indisponible pour le moment. Réessayez dans un instant.',
    it: 'Il servizio non è disponibile in questo momento. Riprova tra poco.',
    'pt-br': 'O serviço está indisponível agora. Tente novamente em instantes.',
  },
  too_many_requests: {
    de: 'Zu viele Versuche. Warten Sie einen Moment und versuchen Sie es erneut.',
    en: 'Too many attempts. Wait a moment and try again.',
    es: 'Demasiados intentos. Espera un momento e inténtalo de nuevo.',
    fr: 'Trop de tentatives. Patientez un instant et réessayez.',
    it: 'Troppi tentativi. Aspetta un momento e riprova.',
    'pt-br': 'Muitas tentativas. Aguarde um momento e tente novamente.',
  },
  unauthorized: {
    de: 'Die Anmeldung wurde nicht akzeptiert. Melden Sie sich erneut an.',
    en: 'The sign-in was not accepted. Sign in again.',
    es: 'No se aceptó el inicio de sesión. Vuelve a iniciar sesión.',
    fr: 'La connexion n’a pas été acceptée. Reconnectez-vous.',
    it: 'L’accesso non è stato accettato. Accedi di nuovo.',
    'pt-br': 'A entrada não foi aceita. Entre novamente.',
  },
  unexpected: UNEXPECTED,
  unprocessable_entity: {
    de: 'Das ist im aktuellen Zustand nicht möglich.',
    en: 'This cannot be done in its current state.',
    es: 'Esto no se puede hacer en su estado actual.',
    fr: 'Cela n’est pas possible dans l’état actuel.',
    it: 'Non è possibile farlo nello stato attuale.',
    'pt-br': 'Isto não pode ser feito no estado atual.',
  },
  unsupported_media_type: {
    de: 'Diese Art von Datei oder Inhalt wird nicht akzeptiert.',
    en: 'This type of file or content is not accepted.',
    es: 'Este tipo de archivo o contenido no se acepta.',
    fr: 'Ce type de fichier ou de contenu n’est pas accepté.',
    it: 'Questo tipo di file o contenuto non è accettato.',
    'pt-br': 'Este tipo de arquivo ou conteúdo não é aceito.',
  },
  validation_error: INVALID_INPUT,
} satisfies CopyTree

/** Every unprefixed code `app.errors` has words for, as the API spells it. */
export const FRAMEWORK_ERROR_CODES = Object.keys(FRAMEWORK_ERRORS)
  .filter((name) => name !== 'unexpected')
  .map((name) => name.toUpperCase())

const LOCALE_LABEL: Copy = {
  de: 'Sprache',
  en: 'Language',
  es: 'Idioma',
  fr: 'Langue',
  it: 'Lingua',
  'pt-br': 'Idioma',
}

const LOCALE_NOT_SAVED: Copy = {
  de: 'Ihre Sprache wurde nicht gespeichert',
  en: 'Your language was not saved',
  es: 'Tu idioma no se guardó',
  fr: 'Votre langue n’a pas été enregistrée',
  it: 'La tua lingua non è stata salvata',
  'pt-br': 'Seu idioma não foi salvo',
}

/** The brand panel beside a split sign-in — a line of welcome and one muted line — and the footer's copyright. */
const CREATE_ACCOUNT: Copy = {
  de: 'Ein Konto erstellen',
  en: 'Create an account',
  es: 'Crear una cuenta',
  fr: 'Créer un compte',
  it: 'Crea un account',
  'pt-br': 'Criar uma conta',
}

const NO_ACCESS: Copy = {
  de: 'Ihr Konto hat keinen Zugriff auf diese App.',
  en: 'Your account has no access to this app.',
  es: 'Tu cuenta no tiene acceso a esta app.',
  fr: 'Votre compte n’a pas accès à cette application.',
  it: 'Il tuo account non ha accesso a questa app.',
  'pt-br': 'Sua conta não tem acesso a este app.',
}

const ACCOUNT_EXISTED: CopyTree = {
  continue: {
    de: 'Weiter',
    en: 'Continue',
    es: 'Continuar',
    fr: 'Continuer',
    it: 'Continua',
    'pt-br': 'Continuar',
  },
  description: {
    de: 'Wir haben Ihr bestehendes Konto verwendet: Ihre Daten bleiben gleich, und die neue Organisation gehört dazu.',
    en: 'We used the account you already had: its details stay the same, and the new organization is yours.',
    es: 'Usamos la cuenta que ya tenías: sus datos siguen iguales y la nueva organización es tuya.',
    fr: 'Nous avons utilisé votre compte existant : ses données restent les mêmes et la nouvelle organisation est à vous.',
    it: 'Abbiamo usato l’account che avevi già: i suoi dati restano uguali e la nuova organizzazione è tua.',
    'pt-br':
      'Usamos a conta que você já tinha: os dados dela continuam os mesmos, e a nova organização é sua.',
  },
  title: {
    de: 'Sie hatten bereits ein Konto',
    en: 'You already had an account',
    es: 'Ya tenías una cuenta',
    fr: 'Vous aviez déjà un compte',
    it: 'Avevi già un account',
    'pt-br': 'Você já tinha uma conta',
  },
}

/** A sign-up the account may already exist for: a code or a provider proves whose it is. */
function accountMayExist(features: Features): boolean {
  const proved =
    features.has('sign_up_email_code') ||
    features.has('sign_up_phone_code') ||
    features.has('sign_in_social')

  return features.has('company') && features.has('open_sign_up') && proved
}

const BRAND_PANEL: CopyTree = {
  copyright: {
    de: '© {year} {brand}',
    en: '© {year} {brand}',
    es: '© {year} {brand}',
    fr: '© {year} {brand}',
    it: '© {year} {brand}',
    'pt-br': '© {year} {brand}',
  },
  tagline: wordsWith(
    'company',
    {
      de: 'Alles, was Ihr Team braucht, an einem Ort.',
      en: 'Everything your team needs, in one place.',
      es: 'Todo lo que tu equipo necesita, en un solo lugar.',
      fr: 'Tout ce dont votre équipe a besoin, au même endroit.',
      it: 'Tutto ciò che serve al tuo team, in un unico posto.',
      'pt-br': 'Tudo o que sua equipe precisa, em um só lugar.',
    },
    {
      de: 'Alles, was Sie brauchen, an einem Ort.',
      en: 'Everything you need, in one place.',
      es: 'Todo lo que necesitas, en un solo lugar.',
      fr: 'Tout ce dont vous avez besoin, au même endroit.',
      it: 'Tutto ciò che ti serve, in un unico posto.',
      'pt-br': 'Tudo o que você precisa, em um só lugar.',
    },
  ),
  welcome: {
    de: 'Willkommen',
    en: 'Welcome',
    es: 'Te damos la bienvenida',
    fr: 'Bienvenue',
    it: 'Ti diamo il benvenuto',
    'pt-br': 'Boas-vindas',
  },
}

/**
 * The account menu's own words: the confirmation every sign-out passes
 * through. The language is not in the menu: it is a field of the Preferences.
 */
const ACCOUNT_MENU: CopyTree = {
  signOut: {
    de: 'Abmelden',
    en: 'Sign out',
    es: 'Cerrar sesión',
    fr: 'Se déconnecter',
    it: 'Esci',
    'pt-br': 'Sair',
  },
  signOutDescription: {
    de: 'Sie müssen sich erneut anmelden, um zurückzukehren. Ihre anderen Geräte bleiben angemeldet.',
    en: 'You will need to sign in again to come back. Your other devices stay signed in.',
    es: 'Tendrás que volver a iniciar sesión para regresar. Tus otros dispositivos siguen conectados.',
    fr: 'Vous devrez vous reconnecter pour revenir. Vos autres appareils restent connectés.',
    it: 'Dovrai accedere di nuovo per tornare. Gli altri tuoi dispositivi restano connessi.',
    'pt-br':
      'Você vai precisar entrar de novo para voltar. Seus outros dispositivos continuam conectados.',
  },
  signOutTitle: {
    de: 'Von Ihrem Konto abmelden?',
    en: 'Sign out of your account?',
    es: '¿Cerrar sesión en tu cuenta?',
    fr: 'Se déconnecter de votre compte ?',
    it: 'Uscire dal tuo account?',
    'pt-br': 'Sair da sua conta?',
  },
}

/**
 * The words of the dialog that proves an address with a code — the same in
 * every subject that uses it (the e-mail to verify, the e-mail to move to):
 * the two steps, where the code went, the countdown and the tip.
 */
const CODE_VERIFICATION: CopyTree = {
  cancel: {
    de: 'Abbrechen',
    en: 'Cancel',
    es: 'Cancelar',
    fr: 'Annuler',
    it: 'Annulla',
    'pt-br': 'Cancelar',
  },
  code: {
    de: 'Bestätigungscode',
    en: 'Verification code',
    es: 'Código de verificación',
    fr: 'Code de vérification',
    it: 'Codice di verifica',
    'pt-br': 'Código de verificação',
  },
  codeIncomplete: {
    de: 'Geben Sie die sechs Ziffern des Codes ein.',
    en: 'Enter the six digits of the code.',
    es: 'Introduce los seis dígitos del código.',
    fr: 'Saisissez les six chiffres du code.',
    it: 'Inserisci le sei cifre del codice.',
    'pt-br': 'Informe os seis dígitos do código.',
  },
  codeStep: {
    de: 'Code eingeben',
    en: 'Enter the code',
    es: 'Escribe el código',
    fr: 'Saisir le code',
    it: 'Inserisci il codice',
    'pt-br': 'Digite o código',
  },
  done: {
    de: 'Fertig',
    en: 'Done',
    es: 'Listo',
    fr: 'Terminer',
    it: 'Fine',
    'pt-br': 'Concluir',
  },
  requestStep: {
    de: 'Code anfordern',
    en: 'Send the code',
    es: 'Envía el código',
    fr: 'Demander le code',
    it: 'Richiedi il codice',
    'pt-br': 'Envie o código',
  },
  resend: {
    de: 'Code erneut senden',
    en: 'Resend code',
    es: 'Reenviar código',
    fr: 'Renvoyer le code',
    it: 'Invia di nuovo il codice',
    'pt-br': 'Reenviar código',
  },
  resendIn: {
    de: 'Code erneut senden in {time}',
    en: 'Resend code in {time}',
    es: 'Reenviar código en {time}',
    fr: 'Renvoyer le code dans {time}',
    it: 'Invia di nuovo il codice tra {time}',
    'pt-br': 'Reenviar código em {time}',
  },
  send: {
    de: 'Code senden',
    en: 'Send code',
    es: 'Enviar código',
    fr: 'Envoyer le code',
    it: 'Invia il codice',
    'pt-br': 'Enviar código',
  },
  sentTo: {
    de: 'Geben Sie den 6-stelligen Code ein, gesendet an',
    en: 'Enter the 6-digit code we sent to',
    es: 'Escribe el código de 6 dígitos que enviamos a',
    fr: 'Saisissez le code à 6 chiffres envoyé à',
    it: 'Inserisci il codice di 6 cifre che abbiamo inviato a',
    'pt-br': 'Digite o código de 6 dígitos que enviamos para',
  },
  tip: CODE_TIP,
}

function appCopy(
  kind: WebAppKind,
  multilingual: boolean,
  audience: string,
  features: Features | undefined,
): CopyTree {
  return copyFor(
    {
      ...(kind === 'audience' ? navigationCopy(audience, features) : {}),
      ...(kind === 'audience'
        ? {
            account: ACCOUNT_MENU,
            codeVerification: CODE_VERIFICATION,
          }
        : {}),
      actions: {
        column: {
          de: 'Optionen',
          en: 'Options',
          es: 'Opciones',
          fr: 'Options',
          it: 'Opzioni',
          'pt-br': 'Opções',
        },
        optionsOf: {
          de: 'Optionen für {name}',
          en: 'Options for {name}',
          es: 'Opciones de {name}',
          fr: 'Options de {name}',
          it: 'Opzioni di {name}',
          'pt-br': 'Opções de {name}',
        },
        ...(kind === 'auth'
          ? {
              createAccount: wordsWhen(
                (features) =>
                  features.has('company') && features.has('open_sign_up'),
                CREATE_ACCOUNT,
              ),
              signInAgain: SIGN_IN_AGAIN,
            }
          : {}),
        tryAgain: {
          de: 'Erneut versuchen',
          en: 'Try again',
          es: 'Intentar de nuevo',
          fr: 'Réessayer',
          it: 'Riprova',
          'pt-br': 'Tentar novamente',
        },
        viewDetails: {
          de: 'Details ansehen',
          en: 'View details',
          es: 'Ver detalles',
          fr: 'Voir les détails',
          it: 'Vedi i dettagli',
          'pt-br': 'Ver detalhes',
        },
      },
      ...(kind === 'auth'
        ? {
            accountExisted: wordsWhen(accountMayExist, ACCOUNT_EXISTED),
            brand: BRAND_PANEL,
            codeExpired: wordsWhen(
              (features) =>
                features.has('code_request') || features.has('contact_code'),
              CODE_EXPIRED,
            ),
          }
        : {}),
      errors: FRAMEWORK_ERRORS,
      readFailed: {
        de: 'Das konnte nicht geladen werden',
        en: 'This could not be loaded',
        es: 'No se pudo cargar',
        fr: 'Le chargement a échoué',
        it: 'Non è stato possibile caricare',
        'pt-br': 'Não foi possível carregar',
      },
      ...(kind === 'audience'
        ? {
            skipToContent: {
              de: 'Zum Inhalt springen',
              en: 'Skip to content',
              es: 'Saltar al contenido',
              fr: 'Aller au contenu',
              it: 'Vai al contenuto',
              'pt-br': 'Pular para o conteúdo',
            },
          }
        : {}),
      ...(multilingual
        ? {
            locale: {
              label: LOCALE_LABEL,
              ...(kind === 'audience'
                ? {
                    notSaved: LOCALE_NOT_SAVED,
                  }
                : {}),
            },
          }
        : {}),
    },
    features,
  )
}

const EMAIL_LABEL: Copy = {
  de: 'E-Mail-Adresse',
  en: 'Email',
  es: 'Correo electrónico',
  fr: 'Adresse e-mail',
  it: 'Indirizzo email',
  'pt-br': 'E-mail',
}

const EMAIL_INVALID: Copy = {
  de: 'Geben Sie eine gültige E-Mail-Adresse ein.',
  en: 'Enter a valid email address.',
  es: 'Introduce un correo electrónico válido.',
  fr: 'Saisissez une adresse e-mail valide.',
  it: 'Inserisci un indirizzo email valido.',
  'pt-br': 'Informe um e-mail válido.',
}

/** An example of the format, never the label again: what a placeholder shows. */
const EMAIL_PLACEHOLDER: Copy = wordsWith(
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

const PERSON_NAME_PLACEHOLDER: Copy = {
  de: 'Ana Ribeiro',
  en: 'Ana Ribeiro',
  es: 'Ana Ribeiro',
  fr: 'Ana Ribeiro',
  it: 'Ana Ribeiro',
  'pt-br': 'Ana Ribeiro',
}

const PASSWORD_PLACEHOLDER: Copy = {
  de: '••••••••••',
  en: '••••••••••',
  es: '••••••••••',
  fr: '••••••••••',
  it: '••••••••••',
  'pt-br': '••••••••••',
}

const CODE_PLACEHOLDER: Copy = {
  de: '000000',
  en: '000000',
  es: '000000',
  fr: '000000',
  it: '000000',
  'pt-br': '000000',
}

const BACK_TO_PASSWORD: Copy = {
  de: 'Mit Passwort anmelden',
  en: 'Sign in with a password',
  es: 'Iniciar sesión con contraseña',
  fr: 'Se connecter avec un mot de passe',
  it: 'Accedi con la password',
  'pt-br': 'Entrar com senha',
}

/** Sign-in by a one-time code: the address first, then the six digits. */
const CODE_SIGN_IN_COPY: CopyTree = wordsWith('sign_in_code', {
  changeEmail: wordsWithout('phone_proof', CHANGE_EMAIL),
  changeIdentifier: wordsWith('phone_proof', CHANGE_IDENTIFIER),
  code: {
    hint: CODE_HINT,
    invalid: {
      de: 'Geben Sie die sechs Ziffern des Codes ein.',
      en: 'Enter the six digits of the code.',
      es: 'Introduce los seis dígitos del código.',
      fr: 'Saisissez les six chiffres du code.',
      it: 'Inserisci le sei cifre del codice.',
      'pt-br': 'Informe os seis dígitos do código.',
    },
    label: {
      de: 'Code',
      en: 'Code',
      es: 'Código',
      fr: 'Code',
      it: 'Codice',
      'pt-br': 'Código',
    },
    placeholder: CODE_PLACEHOLDER,
  },
  description: CODE_SIGN_IN_DESCRIPTION,
  email: wordsWithout('phone_proof', {
    invalid: EMAIL_INVALID,
    label: EMAIL_LABEL,
    placeholder: EMAIL_PLACEHOLDER,
  }),
  resend: RESEND_CODE,
  resendIn: RESEND_CODE_IN,
  send: {
    de: 'Code senden',
    en: 'Send code',
    es: 'Enviar código',
    fr: 'Envoyer le code',
    it: 'Invia il codice',
    'pt-br': 'Enviar código',
  },
  sent: identifierWords({
    de: 'Wenn {email} ein Konto hat, ist der Code unterwegs.',
    en: 'If {email} has an account, a code is on its way.',
    es: 'Si {email} tiene una cuenta, el código ya va en camino.',
    fr: 'Si {email} a un compte, le code est en route.',
    it: 'Se {email} ha un account, il codice è in arrivo.',
    'pt-br': 'Se {email} tiver uma conta, o código já está a caminho.',
  }),
  submit: {
    de: 'Anmelden',
    en: 'Sign in',
    es: 'Iniciar sesión',
    fr: 'Se connecter',
    it: 'Accedi',
    'pt-br': 'Entrar',
  },
  title: wordsWith('sign_in_password', {
    de: 'Mit einem Code anmelden',
    en: 'Sign in with a code',
    es: 'Iniciar sesión con un código',
    fr: 'Se connecter avec un code',
    it: 'Accedi con un codice',
    'pt-br': 'Entrar com um código',
  }),
  usePassword: wordsWith('sign_in_password', BACK_TO_PASSWORD),
})

/**
 * Sign-up: the person, their organization — when signing up founds one — and
 * the password they will use.
 */
function signUpCopy(features: Features | undefined): CopyTree {
  const company = features?.has('company') ?? true

  // An account a provider opens proves its phone in the sign-up's own step, and has no form.
  if (features?.has('sign_up_form') === false) {
    return {
      code: SIGN_UP_CODE_COPY,
    }
  }

  return {
    code: SIGN_UP_CODE_COPY,
    description: company
      ? {
          de: 'Ihre Organisation wird zusammen mit Ihrem Konto erstellt.',
          en: 'Your organization is created with your account.',
          es: 'Tu organización se crea junto con tu cuenta.',
          fr: 'Votre organisation est créée en même temps que votre compte.',
          it: 'La tua organizzazione viene creata insieme al tuo account.',
          'pt-br': 'Sua organização é criada junto com sua conta.',
        }
      : {
          de: 'Mit einem Konto geht es los.',
          en: 'One account is all it takes to start.',
          es: 'Con una cuenta ya puedes empezar.',
          fr: 'Un compte suffit pour commencer.',
          it: 'Basta un account per iniziare.',
          'pt-br': 'Uma conta é tudo de que você precisa para começar.',
        },
    email: wordsWith('email_required', {
      invalid: EMAIL_INVALID,
      label: EMAIL_LABEL,
      placeholder: EMAIL_PLACEHOLDER,
    }),
    haveAccount: {
      de: 'Sie haben schon ein Konto?',
      en: 'Already have an account?',
      es: '¿Ya tienes una cuenta?',
      fr: 'Vous avez déjà un compte ?',
      it: 'Hai già un account?',
      'pt-br': 'Já tem uma conta?',
    },
    name: {
      invalid: {
        de: 'Geben Sie Ihren Namen nur mit Buchstaben ein.',
        en: 'Enter your name, using letters only.',
        es: 'Escribe tu nombre usando solo letras.',
        fr: 'Saisissez votre nom en utilisant uniquement des lettres.',
        it: 'Inserisci il tuo nome usando solo lettere.',
        'pt-br': 'Informe seu nome usando apenas letras.',
      },
      label: {
        de: 'Ihr Name',
        en: 'Your name',
        es: 'Tu nombre',
        fr: 'Votre nom',
        it: 'Il tuo nome',
        'pt-br': 'Seu nome',
      },
      placeholder: PERSON_NAME_PLACEHOLDER,
    },
    ...(company
      ? {
          organization: {
            invalid: {
              de: 'Geben Sie den Namen Ihrer Organisation ein.',
              en: 'Enter the name of your organization.',
              es: 'Escribe el nombre de tu organización.',
              fr: 'Saisissez le nom de votre organisation.',
              it: 'Inserisci il nome della tua organizzazione.',
              'pt-br': 'Informe o nome da sua organização.',
            },
            label: {
              de: 'Organisation',
              en: 'Organization',
              es: 'Organización',
              fr: 'Organisation',
              it: 'Organizzazione',
              'pt-br': 'Organização',
            },
            placeholder: {
              de: 'Ribeiro Reisen',
              en: 'Ribeiro Travel',
              es: 'Ribeiro Viajes',
              fr: 'Ribeiro Voyages',
              it: 'Ribeiro Viaggi',
              'pt-br': 'Ribeiro Turismo',
            },
            tooltip: {
              de: 'Das Unternehmen oder Team, zu dem Ihr Konto gehört. Sie sind Inhaberin oder Inhaber: Sie laden die Menschen ein, mit denen Sie arbeiten, und legen fest, was jede Person tun kann.',
              en: 'The company or team your account belongs to. You are its owner: you invite the people who work with you, and decide what each one can do.',
              es: 'La empresa o el equipo al que pertenece tu cuenta. Eres su propietario: invitas a quienes trabajan contigo y decides qué puede hacer cada uno.',
              fr: 'L’entreprise ou l’équipe à laquelle votre compte appartient. Vous en êtes propriétaire : vous invitez les personnes qui travaillent avec vous et décidez de ce que chacune peut faire.',
              it: 'L’azienda o il team a cui appartiene il tuo account. L’organizzazione è tua: inviti chi lavora con te e decidi cosa può fare ogni persona.',
              'pt-br':
                'A empresa ou equipe a que sua conta pertence. Você é a pessoa proprietária: convida quem trabalha com você e decide o que cada um pode fazer.',
            },
          },
        }
      : {}),
    password: wordsWith('sign_in_password', {
      hint: {
        de: 'Mindestens 10 Zeichen, schwer zu erraten: keine gängigen Wörter, Folgen oder Wiederholungen.',
        en: 'At least 10 characters, hard to guess: no common words, sequences or repeats.',
        es: 'Al menos 10 caracteres, difícil de adivinar: sin palabras comunes, secuencias ni repeticiones.',
        fr: 'Au moins 10 caractères, difficiles à deviner : pas de mots courants, de suites ni de répétitions.',
        it: 'Almeno 10 caratteri, difficili da indovinare: niente parole comuni, sequenze o ripetizioni.',
        'pt-br':
          'Pelo menos 10 caracteres, difícil de adivinhar: sem palavras comuns, sequências ou repetições.',
      },
      label: {
        de: 'Passwort',
        en: 'Password',
        es: 'Contraseña',
        fr: 'Mot de passe',
        it: 'Password',
        'pt-br': 'Senha',
      },
      placeholder: PASSWORD_PLACEHOLDER,
    }),
    phone: wordsWith('phone_required', PHONE_COPY),
    signIn: {
      de: 'Anmelden',
      en: 'Sign in',
      es: 'Iniciar sesión',
      fr: 'Se connecter',
      it: 'Accedi',
      'pt-br': 'Entrar',
    },
    submit: {
      de: 'Konto erstellen',
      en: 'Create account',
      es: 'Crear cuenta',
      fr: 'Créer le compte',
      it: 'Crea l’account',
      'pt-br': 'Criar conta',
    },
    title: {
      de: 'Erstellen Sie Ihr {brand}-Konto',
      en: 'Create your {brand} account',
      es: 'Crea tu cuenta de {brand}',
      fr: 'Créez votre compte {brand}',
      it: 'Crea il tuo account {brand}',
      'pt-br': 'Crie sua conta em {brand}',
    },
  }
}

/**
 * The social sign-in buttons on the sign-in and sign-up screens, and the page
 * a provider's window lands on. The providers' names are brands and stay as
 * they are in every language.
 */
const SOCIAL_SIGN_IN_COPY: CopyTree = wordsWith('sign_in_social', {
  apple: wordsWith('sign_in_apple', {
    de: 'Weiter mit Apple',
    en: 'Continue with Apple',
    es: 'Continuar con Apple',
    fr: 'Continuer avec Apple',
    it: 'Continua con Apple',
    'pt-br': 'Continuar com Apple',
  }),
  back: wordsWith('sign_in_redirect', {
    de: 'Zurück zur Anmeldung',
    en: 'Back to sign-in',
    es: 'Volver al inicio de sesión',
    fr: 'Retour à la connexion',
    it: 'Torna all’accesso',
    'pt-br': 'Voltar para a entrada',
  }),
  blocked: wordsWith('sign_in_apple', {
    de: 'Ihr Browser hat das Apple-Fenster blockiert. Erlauben Sie Pop-ups auf dieser Seite und versuchen Sie es erneut.',
    en: 'Your browser blocked the Apple window. Allow pop-ups for this page and try again.',
    es: 'Tu navegador bloqueó la ventana de Apple. Permite las ventanas emergentes en esta página e inténtalo de nuevo.',
    fr: 'Votre navigateur a bloqué la fenêtre d’Apple. Autorisez les pop-ups sur cette page et réessayez.',
    it: 'Il tuo browser ha bloccato la finestra di Apple. Consenti i pop-up su questa pagina e riprova.',
    'pt-br':
      'Seu navegador bloqueou a janela da Apple. Permita pop-ups nesta página e tente de novo.',
  }),
  facebook: wordsWith('sign_in_facebook', {
    de: 'Weiter mit Facebook',
    en: 'Continue with Facebook',
    es: 'Continuar con Facebook',
    fr: 'Continuer avec Facebook',
    it: 'Continua con Facebook',
    'pt-br': 'Continuar com Facebook',
  }),
  failed: {
    de: 'Der Anbieter hat Ihr Konto nicht bestätigt. Versuchen Sie es erneut.',
    en: 'The provider did not confirm your account. Try again.',
    es: 'El proveedor no confirmó tu cuenta. Inténtalo de nuevo.',
    fr: 'Le fournisseur n’a pas confirmé votre compte. Réessayez.',
    it: 'Il provider non ha confermato il tuo account. Riprova.',
    'pt-br': 'O provedor não confirmou sua conta. Tente de novo.',
  },
  google: wordsWith('sign_in_google', {
    de: 'Weiter mit Google',
    en: 'Continue with Google',
    es: 'Continuar con Google',
    fr: 'Continuer avec Google',
    it: 'Continua con Google',
    'pt-br': 'Continuar com Google',
  }),
  microsoft: wordsWith('sign_in_microsoft', {
    de: 'Weiter mit Microsoft',
    en: 'Continue with Microsoft',
    es: 'Continuar con Microsoft',
    fr: 'Continuer avec Microsoft',
    it: 'Continua con Microsoft',
    'pt-br': 'Continuar com Microsoft',
  }),
  none: wordsWhen(
    (features) =>
      !features.has('sign_in_password') && !features.has('sign_in_code'),
    {
      de: 'Hier ist noch keine Anmeldung eingerichtet.',
      en: 'No way to sign in is set up here yet.',
      es: 'Aún no hay ninguna forma de iniciar sesión configurada.',
      fr: 'Aucun moyen de connexion n’est encore configuré ici.',
      it: 'Qui non è ancora configurato alcun modo per accedere.',
      'pt-br': 'Ainda não há uma forma de entrar configurada aqui.',
    },
  ),
  returning: wordsWith('sign_in_redirect', {
    de: 'Ihre Anmeldung wird abgeschlossen…',
    en: 'Finishing your sign-in…',
    es: 'Terminando tu inicio de sesión…',
    fr: 'Finalisation de votre connexion…',
    it: 'Completamento dell’accesso…',
    'pt-br': 'Concluindo sua entrada…',
  }),
})

const SIGN_IN_EMAIL_COPY: CopyTree = {
  invalid: EMAIL_INVALID,
  label: EMAIL_LABEL,
  placeholder: EMAIL_PLACEHOLDER,
}

/**
 * The sign-in screen's words. Their one owner is `packages/oauth-clients`
 * (`<scope>/oauth-clients/i18n`): the sign-in app's catalogue reads them
 * from there, and so does every app's E2E suite, which signs a person in on
 * that screen — no app imports another's catalogue (`STR-11`). The product's
 * name is the `{brand}` argument, filled from `brand.name` where the words are
 * shown (`ARC-TOP-11`): no locale spells it.
 */
export function signInScreenCopy(): CopyTree {
  return {
    description: SIGN_IN_DESCRIPTION,
    email: wordsWhen(
      (features) =>
        features.has('sign_in_password') || features.has('sign_in_code'),
      wordsWithout('phone_proof', SIGN_IN_EMAIL_COPY),
    ),
    forgotPassword: wordsWith('sign_in_password', {
      de: 'Passwort vergessen?',
      en: 'Forgot your password?',
      es: '¿Olvidaste tu contraseña?',
      fr: 'Mot de passe oublié ?',
      it: 'Hai dimenticato la password?',
      'pt-br': 'Esqueceu sua senha?',
    }),
    identifier: wordsWhen(
      (features) =>
        features.has('sign_in_password') || features.has('sign_in_code'),
      identifierCopy(SIGN_IN_EMAIL_COPY),
    ),
    missingTransaction: {
      de: 'Öffnen Sie diese Seite aus der Anwendung, bei der Sie sich anmelden möchten.',
      en: 'Open this page from the application you want to sign in to.',
      es: 'Abre esta página desde la aplicación en la que quieres iniciar sesión.',
      fr: 'Ouvrez cette page depuis l’application à laquelle vous voulez vous connecter.',
      it: 'Apri questa pagina dall’applicazione a cui vuoi accedere.',
      'pt-br':
        'Abra esta página a partir do aplicativo em que você quer entrar.',
    },
    noAccess: NO_ACCESS,
    noAccount: wordsWith('sign_up_form', {
      de: 'Noch kein Konto?',
      en: 'No account yet?',
      es: '¿Aún no tienes cuenta?',
      fr: 'Pas encore de compte ?',
      it: 'Non hai ancora un account?',
      'pt-br': 'Ainda não tem conta?',
    }),
    password: wordsWith('sign_in_password', {
      label: {
        de: 'Passwort',
        en: 'Password',
        es: 'Contraseña',
        fr: 'Mot de passe',
        it: 'Password',
        'pt-br': 'Senha',
      },
      placeholder: PASSWORD_PLACEHOLDER,
      required: {
        de: 'Geben Sie Ihr Passwort ein.',
        en: 'Enter your password.',
        es: 'Introduce tu contraseña.',
        fr: 'Saisissez votre mot de passe.',
        it: 'Inserisci la tua password.',
        'pt-br': 'Informe sua senha.',
      },
    }),
    signUp: wordsWith('sign_up_form', CREATE_ACCOUNT),
    submit: wordsWith('sign_in_password', {
      de: 'Anmelden',
      en: 'Sign in',
      es: 'Iniciar sesión',
      fr: 'Se connecter',
      it: 'Accedi',
      'pt-br': 'Entrar',
    }),
    title: {
      de: 'Bei {brand} anmelden',
      en: 'Sign in to {brand}',
      es: 'Iniciar sesión en {brand}',
      fr: 'Se connecter à {brand}',
      it: 'Accedi a {brand}',
      'pt-br': 'Entrar em {brand}',
    },
    useCode: wordsWhen(
      (features) =>
        features.has('sign_in_password') && features.has('sign_in_code'),
      SIGN_IN_USE_CODE,
    ),
  }
}

/** The sign-in screen's words in one locale, as `packages/oauth-clients` holds them. */
export function signInScreenMessages(
  locale: SupportedLocale,
  features?: Features,
): MessageTree {
  return project(copyFor(signInScreenCopy(), features), locale)
}

/** The proved address of a person who had none: no previous one got a notice. */
const EMAIL_ADDED: Copy = {
  de: 'Melden Sie sich ab jetzt auch damit an.',
  en: 'You can sign in with it from now on.',
  es: 'Desde ahora también puedes iniciar sesión con él.',
  fr: 'Vous pouvez désormais vous connecter avec elle.',
  it: 'Da ora puoi accedere anche con questa.',
  'pt-br': 'A partir de agora você também pode entrar com ele.',
}

function iamCopy(
  kind: WebAppKind,
  audience: string,
  features: Features | undefined,
): CopyTree {
  if (kind === 'audience') {
    return {
      ...iamScreensCopy(kind, audience, features),
      errors: iamErrorsOf(features),
      profile: {
        contact: PROFILE_CONTACT_COPY,
        deletion: PROFILE_DELETION_COPY,
        description: {
          de: 'Wie Sie erscheinen und in welcher Zeitzone Ihre Daten angezeigt werden.',
          en: 'How you appear, and where your dates are shown.',
          es: 'Cómo apareces y en qué zona se muestran tus fechas.',
          fr: 'Comment vous apparaissez et dans quel fuseau vos dates sont affichées.',
          it: 'Come appari e in quale fuso orario vengono mostrate le tue date.',
          'pt-br': 'Como você aparece e em que fuso suas datas são mostradas.',
        },
        details: {
          change: {
            de: 'Ändern',
            en: 'Change',
            es: 'Cambiar',
            fr: 'Modifier',
            it: 'Modifica',
            'pt-br': 'Alterar',
          },
          changeOf: {
            de: '{field} ändern',
            en: 'Change {field}',
            es: 'Cambiar {field}',
            fr: 'Modifier {field}',
            it: 'Modifica {field}',
            'pt-br': 'Alterar {field}',
          },
          email: wordsWith('email', {
            de: 'E-Mail-Adresse',
            en: 'Email',
            es: 'Correo electrónico',
            fr: 'Adresse e-mail',
            it: 'Indirizzo email',
            'pt-br': 'E-mail',
          }),
          empty: CONTACT_EMPTY,
          ...((features?.has('company') ?? true)
            ? {
                organization: {
                  de: 'Organisation',
                  en: 'Organization',
                  es: 'Organización',
                  fr: 'Organisation',
                  it: 'Organizzazione',
                  'pt-br': 'Organização',
                },
              }
            : {}),
          phone: wordsWith('phone', PHONE_LABEL),
          role: {
            de: 'Rolle',
            en: 'Role',
            es: 'Rol',
            fr: 'Rôle',
            it: 'Ruolo',
            'pt-br': 'Papel',
          },
        },
        email: wordsWith('email_proof', {
          dialog: {
            de: 'Ihre Anmeldung wechselt zur neuen Adresse, sobald Sie sie mit einem Code bestätigen.',
            en: 'Your sign-in moves to the new address once you confirm it with a code.',
            es: 'Tu acceso pasa a la nueva dirección cuando la confirmas con un código.',
            fr: 'Votre connexion passe à la nouvelle adresse dès que vous la confirmez avec un code.',
            it: 'Il tuo accesso passa al nuovo indirizzo quando lo confermi con un codice.',
            'pt-br':
              'Seu acesso passa para o novo endereço quando você o confirma com um código.',
          },
          highlights: {
            notices: {
              de: 'Sicherheitshinweise gehen an die neue Adresse',
              en: 'Security notices go to the new address',
              es: 'Los avisos de seguridad van a la nueva dirección',
              fr: 'Les avis de sécurité vont à la nouvelle adresse',
              it: 'Gli avvisi di sicurezza vanno al nuovo indirizzo',
              'pt-br': 'Os avisos de segurança vão para o novo endereço',
            },
            previous: wordsWith('email_required', {
              de: 'Wir informieren Ihre aktuelle Adresse über die Änderung',
              en: 'We let your current address know about the change',
              es: 'Avisamos del cambio a tu dirección actual',
              fr: 'Nous informons votre adresse actuelle du changement',
              it: 'Avvisiamo il tuo indirizzo attuale del cambio',
              'pt-br': 'Avisamos seu endereço atual sobre a troca',
            }),
            signIn: {
              de: 'Ab dann melden Sie sich mit der neuen Adresse an',
              en: 'You sign in with the new address from then on',
              es: 'Desde entonces inicias sesión con la nueva dirección',
              fr: 'Vous vous connectez ensuite avec la nouvelle adresse',
              it: 'Da quel momento accedi con il nuovo indirizzo',
              'pt-br': 'A partir daí você entra com o novo endereço',
            },
          },
          invalid: {
            de: 'Geben Sie eine gültige E-Mail-Adresse ein.',
            en: 'Enter a valid email.',
            es: 'Escribe un correo válido.',
            fr: 'Saisissez une adresse e-mail valide.',
            it: 'Inserisci un’email valida.',
            'pt-br': 'Informe um e-mail válido.',
          },
          newLabel: {
            de: 'Neue E-Mail-Adresse',
            en: 'New email',
            es: 'Nuevo correo',
            fr: 'Nouvelle adresse e-mail',
            it: 'Nuova email',
            'pt-br': 'Novo e-mail',
          },
          notChanged: {
            de: 'Ihre E-Mail-Adresse wurde nicht geändert',
            en: 'Your email was not changed',
            es: 'Tu correo no se cambió',
            fr: 'Votre adresse e-mail n’a pas été modifiée',
            it: 'La tua email non è stata modificata',
            'pt-br': 'Seu e-mail não foi alterado',
          },
          notSent: {
            de: 'Der Code wurde nicht gesendet',
            en: 'The code was not sent',
            es: 'El código no se envió',
            fr: 'Le code n’a pas été envoyé',
            it: 'Il codice non è stato inviato',
            'pt-br': 'O código não foi enviado',
          },
          placeholder: {
            de: 'anna@acme.com',
            en: 'jane@acme.com',
            es: 'ana@acme.es',
            fr: 'anne@acme.com',
            it: 'anna@acme.com',
            'pt-br': 'ana@acme.com.br',
          },
          saved: {
            de: 'Ihre E-Mail-Adresse wurde geändert',
            en: 'Your email was changed',
            es: 'Tu correo se cambió',
            fr: 'Votre adresse e-mail a été modifiée',
            it: 'La tua email è stata modificata',
            'pt-br': 'Seu e-mail foi alterado',
          },
          savedDescription: wordsWith(
            'email_required',
            {
              de: 'Melden Sie sich ab jetzt damit an. Ihre bisherige Adresse hat einen Hinweis erhalten.',
              en: 'Sign in with it from now on; your previous address got a notice.',
              es: 'Inicia sesión con ella desde ahora; tu dirección anterior recibió un aviso.',
              fr: 'Connectez-vous avec elle désormais. Votre ancienne adresse a reçu un avis.',
              it: 'Da ora accedi con questa. Il tuo indirizzo precedente ha ricevuto un avviso.',
              'pt-br':
                'Entre com ele a partir de agora; seu endereço anterior recebeu um aviso.',
            },
            EMAIL_ADDED,
          ),
          submit: {
            de: 'E-Mail-Adresse ändern',
            en: 'Change email',
            es: 'Cambiar correo',
            fr: 'Modifier l’adresse e-mail',
            it: 'Modifica email',
            'pt-br': 'Alterar e-mail',
          },
          title: {
            de: 'Ändern Sie Ihre E-Mail-Adresse',
            en: 'Change your email',
            es: 'Cambia tu correo',
            fr: 'Modifiez votre adresse e-mail',
            it: 'Modifica la tua email',
            'pt-br': 'Altere seu e-mail',
          },
        }),
        name: {
          cancel: {
            de: 'Abbrechen',
            en: 'Cancel',
            es: 'Cancelar',
            fr: 'Annuler',
            it: 'Annulla',
            'pt-br': 'Cancelar',
          },
          dialog: wordsWith(
            'company',
            {
              de: 'Wie die Menschen, mit denen Sie arbeiten, Sie sehen.',
              en: 'How the people you work with see you.',
              es: 'Cómo te ven las personas con quienes trabajas.',
              fr: 'Comment les personnes avec qui vous travaillez vous voient.',
              it: 'Come ti vedono le persone con cui lavori.',
              'pt-br': 'Como as pessoas com quem você trabalha te veem.',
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
          invalid: {
            de: 'Geben Sie Ihren Namen nur mit Buchstaben ein.',
            en: 'Enter your name, using letters only.',
            es: 'Escribe tu nombre usando solo letras.',
            fr: 'Saisissez votre nom en utilisant uniquement des lettres.',
            it: 'Inserisci il tuo nome usando solo lettere.',
            'pt-br': 'Informe seu nome usando apenas letras.',
          },
          label: {
            de: 'Name',
            en: 'Name',
            es: 'Nombre',
            fr: 'Nom',
            it: 'Nome',
            'pt-br': 'Nome',
          },
          notSaved: {
            de: 'Ihr Name wurde nicht gespeichert',
            en: 'Your name was not saved',
            es: 'Tu nombre no se guardó',
            fr: 'Votre nom n’a pas été enregistré',
            it: 'Il tuo nome non è stato salvato',
            'pt-br': 'Seu nome não foi salvo',
          },
          placeholder: {
            de: 'Anna Schneider',
            en: 'Jane Smith',
            es: 'Ana García',
            fr: 'Anne Dupont',
            it: 'Anna Rossi',
            'pt-br': 'Ana Ribeiro',
          },
          saved: {
            de: 'Ihr Name wurde gespeichert',
            en: 'Your name was saved',
            es: 'Tu nombre se guardó',
            fr: 'Votre nom a été enregistré',
            it: 'Il tuo nome è stato salvato',
            'pt-br': 'Seu nome foi salvo',
          },
          submit: {
            de: 'Speichern',
            en: 'Save',
            es: 'Guardar',
            fr: 'Enregistrer',
            it: 'Salva',
            'pt-br': 'Salvar',
          },
          title: {
            de: 'Ändern Sie Ihren Namen',
            en: 'Change your name',
            es: 'Cambia tu nombre',
            fr: 'Modifiez votre nom',
            it: 'Modifica il tuo nome',
            'pt-br': 'Altere seu nome',
          },
        },
        phone: PROFILE_PHONE_COPY,
        photo: PROFILE_PHOTO_COPY,
        socialIdentities: PROFILE_SOCIAL_IDENTITIES_COPY,
        title: {
          de: 'Ihr Profil',
          en: 'Your profile',
          es: 'Tu perfil',
          fr: 'Votre profil',
          it: 'Il tuo profilo',
          'pt-br': 'Seu perfil',
        },
        unavailable: {
          de: 'Ihr Profil ist nicht verfügbar',
          en: 'Your profile is unavailable',
          es: 'Tu perfil no está disponible',
          fr: 'Votre profil est indisponible',
          it: 'Il tuo profilo non è disponibile',
          'pt-br': 'Seu perfil está indisponível',
        },
        zone: {
          invalid: {
            de: 'Wählen Sie eine Zeitzone aus der Liste.',
            en: 'Pick a time zone from the list.',
            es: 'Elige una zona horaria de la lista.',
            fr: 'Choisissez un fuseau horaire dans la liste.',
            it: 'Scegli un fuso orario dall’elenco.',
            'pt-br': 'Escolha um fuso horário da lista.',
          },
          label: {
            de: 'Zeitzone',
            en: 'Time zone',
            es: 'Zona horaria',
            fr: 'Fuseau horaire',
            it: 'Fuso orario',
            'pt-br': 'Fuso horário',
          },
          notSaved: {
            de: 'Ihre Zeitzone wurde nicht gespeichert',
            en: 'Your time zone was not saved',
            es: 'Tu zona horaria no se guardó',
            fr: 'Votre fuseau horaire n’a pas été enregistré',
            it: 'Il tuo fuso orario non è stato salvato',
            'pt-br': 'Seu fuso horário não foi salvo',
          },
          placeholder: {
            de: 'Europe/Berlin',
            en: 'America/New York',
            es: 'Europe/Madrid',
            fr: 'Europe/Paris',
            it: 'Europe/Rome',
            'pt-br': 'America/Sao Paulo',
          },
          search: {
            de: 'Zeitzonen suchen',
            en: 'Search time zones',
            es: 'Buscar zonas horarias',
            fr: 'Rechercher des fuseaux horaires',
            it: 'Cerca fusi orari',
            'pt-br': 'Buscar fusos horários',
          },
          tooltip: {
            de: 'Alle Daten und Uhrzeiten der Anwendung werden in dieser Zeitzone angezeigt. Neue Konten beginnen in der Zeitzone des Browsers, in dem sie erstellt wurden.',
            en: 'Every date and time in the app is shown in this zone. New accounts start in the zone of the browser they were opened in.',
            es: 'Todas las fechas y horas de la aplicación se muestran en esta zona. Una cuenta nueva empieza en la zona del navegador desde el que se registró.',
            fr: 'Toutes les dates et heures de l’application sont affichées dans ce fuseau. Un nouveau compte commence dans le fuseau du navigateur où il a été créé.',
            it: 'Tutte le date e gli orari dell’applicazione sono mostrati in questo fuso. Un nuovo account parte dal fuso del browser in cui è stato creato.',
            'pt-br':
              'Todas as datas e horários do aplicativo aparecem neste fuso. Uma conta nova começa no fuso do navegador em que foi criada.',
          },
        },
      },
      shippedRoles: wordsWithout('localized_content', SHIPPED_ROLES_COPY),
    }
  }

  return {
    ...iamScreensCopy(kind, audience, features),
    code: CODE_SIGN_IN_COPY,
    email: ACCOUNT_EMAIL_COPY,
    errors: iamErrorsOf(features),
    phone: ACCOUNT_PHONE_COPY,
    shippedRoles: wordsWithout('localized_content', SHIPPED_ROLES_COPY),
    signIn: signInScreenCopy(),
    signUp: wordsWhen(
      (asked) => asked.has('sign_up_form') || asked.has('contact_code'),
      signUpCopy(features),
    ),
    social: SOCIAL_SIGN_IN_COPY,
  }
}

/**
 * A domain's namespace as `add domain` creates it: the words for the one code
 * every module raises, `<domain>.not_found`, in this locale. The rest of the
 * domain's codes are added here as its catalogue grows.
 */
export function domainMessages(locale: SupportedLocale): MessageTree {
  return {
    errors: {
      not_found: NOT_FOUND[locale],
    },
  }
}

/**
 * The namespaces the CLI writes into every web app itself: the app's own, and
 * one per prefix a generated API answers with by default — `iam` (the domain),
 * `access` (its guards, `@turystack/nestjs-access`), `validation`
 * (`@turystack/nestjs-server`), and the libraries the API is born with.
 */
export const WEB_NAMESPACES = [
  'app',
  'iam',
  'access',
  'validation',
  'oauth',
  'social_auth',
  'database',
  'i18n',
  'rate_limit',
] as const

/**
 * The namespaces a web app writes itself: its own copy and its domain's. The
 * libraries' error messages come from \`@turystack/react-i18n\`
 * (\`libraryErrorMessages\`), spread into each locale's barrel — the library
 * that answers a code is the one that words it.
 */
export const LOCAL_WEB_NAMESPACES = [
  'app',
  'iam',
] as const

/**
 * The prefixes the error codes of Turystack libraries carry (ERR-9), the ones
 * a generated API answers with and the ones a project wires in later
 * (`nestjs-http`, `nestjs-notifications`, `nestjs-storage`…). A domain named like one
 * would share its namespace with the library's codes.
 */
export const LIBRARY_ERROR_PREFIXES = [
  'access',
  'database',
  'email',
  'file_transfer',
  'http',
  'i18n',
  'idempotency',
  'lock',
  'notifications',
  'oauth',
  'rate_limit',
  'resilience',
  'search',
  'social_auth',
  'storage',
  'validation',
] as const

/**
 * What a domain cannot be called: a namespace the CLI writes, or a library's
 * prefix. A kebab-case name is compared with `_` for `-`, so `rate-limit` is
 * refused as `rate_limit` is.
 */
export const RESERVED_NAMESPACES = [
  ...new Set<string>([
    ...WEB_NAMESPACES,
    ...LIBRARY_ERROR_PREFIXES,
  ]),
].sort()

export function isReservedNamespace(name: string): boolean {
  return RESERVED_NAMESPACES.includes(name.replaceAll('-', '_'))
}

/** The identifier a namespace is imported under: `socialAuth`, `orderItem`. */
function namespaceIdentifier(namespace: string): string {
  return camelCase(namespace.replaceAll('_', '-'))
}

function quote(text: string): string {
  return `'${text.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`
}

function propertyName(name: string): string {
  const isIdentifier = /^[A-Za-z_$][\w$]*$/u.test(name)

  return isIdentifier ? name : quote(name)
}

/** \`.en\`, or \`['pt-br']\` where a dot cannot reach the key. */
export function memberAccess(name: string): string {
  const isIdentifier = /^[A-Za-z_$][\w$]*$/u.test(name)

  return isIdentifier ? `.${name}` : `[${quote(name)}]`
}

/** A message tree as an object literal, nested and indented the way Biome prints it. */
export function renderMessageTree(tree: MessageTree, depth = 0): string {
  const entries = Object.entries(tree)

  if (entries.length === 0) {
    return '{}'
  }

  const pad = '  '.repeat(depth + 1)
  const lines = entries.map(
    ([name, value]) =>
      `${pad}${propertyName(name)}: ${
        typeof value === 'string'
          ? quote(value)
          : renderMessageTree(value, depth + 1)
      },`,
  )

  return `{\n${lines.join('\n')}\n${'  '.repeat(depth)}}`
}

/** The identifier a locale's messages are imported under: `en`, `ptBr`, `es`. */
export function localeIdentifier(locale: string): string {
  return camelCase(locale)
}

/**
 * One namespace of one locale.
 *
 * The base is `as const`, which makes it the contract: its literal messages
 * are what use-intl reads keys and ICU parameters from. Every other locale
 * `satisfies LocaleMessages<typeof base>`, so a missing or extra key fails
 * `tsc` in the file that has it.
 */
export function renderNamespaceFile(options: {
  baseLocale: string
  locale: string
  messages: MessageTree
  namespace: string
}): string {
  const literal = renderMessageTree(options.messages)

  if (options.locale === options.baseLocale) {
    return `export default ${literal} as const
`
  }

  const base = localeIdentifier(options.baseLocale)

  return `import type { LocaleMessages } from '@turystack/i18n'

import type ${base} from '../../${options.baseLocale}/${options.namespace}/index.js'

export default ${literal} satisfies LocaleMessages<typeof ${base}>
`
}

/**
 * The barrel of one locale: one import and one key per namespace.
 *
 * The two `turystack:` markers are where `turystack add domain` registers the
 * namespace it creates, so the file stays the project's own and still grows.
 */
export function renderLocaleIndex(options: {
  baseLocale: string
  /** A web app's barrel opens with the libraries' messages for this locale. */
  libraryMessages?: boolean
  locale: string
  namespaces: readonly string[]
}): string {
  const imports = options.namespaces
    .map(
      (namespace) =>
        `import ${namespaceIdentifier(namespace)} from './${namespace}/index.js'`,
    )
    .join('\n')
  const keys = options.namespaces
    .map((namespace) => {
      const identifier = namespaceIdentifier(namespace)

      return identifier === namespace
        ? `  ${namespace},`
        : `  ${quote(namespace)}: ${identifier},`
    })
    .join('\n')

  const library = options.libraryMessages
    ? `  ...libraryErrorMessages${memberAccess(options.locale)},\n`
    : ''
  const libraryImport = options.libraryMessages
    ? "import { libraryErrorMessages } from '@turystack/react-i18n'\n\n"
    : ''

  if (options.locale === options.baseLocale) {
    return `${libraryImport}${imports}

// turystack:i18n-imports
export default {
${library}${keys}
  // turystack:i18n-namespaces
} as const
`
  }

  const base = localeIdentifier(options.baseLocale)

  return `import type { LocaleMessages } from '@turystack/i18n'
${options.libraryMessages ? "import { libraryErrorMessages } from '@turystack/react-i18n'\n" : ''}
import type ${base} from '../${options.baseLocale}/index.js'
${imports}

// turystack:i18n-imports
export default {
${library}${keys}
  // turystack:i18n-namespaces
} satisfies LocaleMessages<typeof ${base}>
`
}

/** The lines `add domain` inserts above the markers of a locale's barrel. */
export function namespaceRegistration(namespace: string): {
  import: string
  key: string
} {
  const identifier = namespaceIdentifier(namespace)

  return {
    import: `import ${identifier} from './${namespace}/index.js'`,
    key:
      identifier === namespace
        ? `  ${namespace},`
        : `  ${quote(namespace)}: ${identifier},`,
  }
}

function literalList(values: readonly string[]): string {
  return `[\n${values.map((value) => `  ${quote(value)},`).join('\n')}\n]`
}

function literalRecord(
  locales: readonly SupportedLocale[],
  table: Record<SupportedLocale, string>,
): string {
  return `{\n${locales
    .map((locale) => `  ${propertyName(locale)}: ${quote(table[locale])},`)
    .join('\n')}\n}`
}

function renderWebIndex(
  locales: readonly SupportedLocale[],
  baseLocale: SupportedLocale,
): string {
  const base = localeIdentifier(baseLocale)
  const loaders = locales
    .map(
      (locale) =>
        `  ${propertyName(locale)}: () => import('./${locale}/index.js'),`,
    )
    .join('\n')

  return `import type { LocaleMessages } from '@turystack/i18n'
import type { LocaleCatalog } from '@turystack/react-i18n'

import type ${base} from './${baseLocale}/index.js'

export const locales = ${literalList(locales)} as const

export const baseLocale = ${quote(baseLocale)}

export type Locale = (typeof locales)[number]

export type Messages = typeof ${base}

export const localeTags: Record<Locale, string> = ${literalRecord(locales, LOCALE_TAGS)}
${
  locales.length > 1
    ? `
export const localeNames: Record<Locale, string> = ${literalRecord(locales, LOCALE_NAMES)}
`
    : ''
}
const loaders: Record<
  Locale,
  () => Promise<{
    default: LocaleMessages<Messages>
  }>
> = {
${loaders}
}

/**
 * One locale's messages, loaded on demand so a reader downloads only theirs.
 * Every locale has the base's shape — \`satisfies\` proved it — so its
 * messages are typed as the base's.
 */
export async function loadMessages(locale: Locale): Promise<Messages> {
  const loaded = await loaders[locale]()

  return loaded.default as Messages
}

/** What \`LocaleProvider\` of \`@turystack/react-i18n\` switches between. */
export const catalog: LocaleCatalog<Locale, Messages> = {
  baseLocale,
  loadMessages,
  localeTags,
  locales,
}
`
}

const WEB_USE_INTL_D_TS = `import type { Locale, Messages } from './index.js'

declare module 'use-intl' {
  interface AppConfig {
    Locale: Locale
    Messages: Messages
  }
}
`

/**
 * One locale's `app` and `iam` messages of a product app, as the CLI writes
 * them into it: what `packages/web-ui` specs read, from the same copy, so the
 * words a spec expects are the words an app ships.
 */
export function productAppMessages(options: {
  audience: string
  /** What the project was asked for; every word of the IAM without it. */
  features?: Features
  locale: SupportedLocale
  multilingual: boolean
}): MessageTree {
  return {
    app: project(
      appCopy(
        'audience',
        options.multilingual,
        options.audience,
        options.features,
      ),
      options.locale,
    ),
    iam: project(
      copyFor(
        iamCopy('audience', options.audience, options.features),
        options.features,
      ),
      options.locale,
    ),
  }
}

/** The history's words in one locale: what `packages/web-ui` specs read of the `audit` namespace. */
export function historyMessages(
  locale: SupportedLocale,
  features?: Features,
): MessageTree {
  return project(copyFor(HISTORY_COPY, features), locale)
}

/** The notices' words in one locale: what `packages/web-ui` specs read of the `notification` namespace. */
export function notificationMessages(
  locale: SupportedLocale,
  features?: Features,
): MessageTree {
  return project(copyFor(NOTIFICATION_COPY, features), locale)
}

/** The storage's refusals in one locale: what `packages/web-ui` specs read of the `storage` namespace. */
export function storageMessages(locale: SupportedLocale): MessageTree {
  return project(STORAGE_COPY, locale)
}

export type WebI18nContext = {
  baseLocale: SupportedLocale
  /** Every domain package besides `iam`, each with a namespace of its own. */
  domains: readonly string[]
  /** What the project was asked for; every word of the IAM without it. */
  features?: Features
  kind: WebAppKind
  locales: readonly SupportedLocale[]
  /**
   * The audience a product app consumes: which management screens it has,
   * and so which words. The auth app and an audience added later have none.
   */
  audience?: string
  /**
   * The project's npm scope (`@acme`): the sign-in app reads the sign-in
   * screen's words from `<scope>/oauth-clients/i18n`.
   */
  scope?: string
}

/** Where the sign-in screen's words stand in the sign-in app's `iam` file. */
const SIGN_IN_REFERENCE = '\u0000signInMessages'

/**
 * The sign-in app's `iam` file: its own words, and the sign-in screen's read
 * from their owner, `<scope>/oauth-clients/i18n` — the same object the E2E
 * suites sign in with.
 */
function renderSignInAppIam(options: {
  baseLocale: SupportedLocale
  locale: SupportedLocale
  messages: MessageTree
  scope: string
}): string {
  const rendered = renderNamespaceFile({
    baseLocale: options.baseLocale,
    locale: options.locale,
    messages: {
      ...options.messages,
      signIn: SIGN_IN_REFERENCE,
    },
    namespace: 'iam',
  }).replace(
    quote(SIGN_IN_REFERENCE),
    `signInMessages.${localeIdentifier(options.locale)}`,
  )
  const signInImport = `import { signInMessages } from '${options.scope}/oauth-clients/i18n'\n\n`
  const baseImport = rendered.indexOf('import type ')
  const isBase = options.locale === options.baseLocale

  if (isBase) {
    return `${signInImport}${rendered}`
  }

  // After `@turystack/i18n` and before the relative base: the order Biome
  // keeps (packages, `@turystack`, the project's scope, then paths).
  const relativeBase = rendered.indexOf('import type ', baseImport + 1)

  return `${rendered.slice(0, relativeBase)}${signInImport}${rendered.slice(relativeBase)}`
}

/** The namespaces a web app's barrel imports, in the order it lists them. */
export function webNamespaces(domains: readonly string[]): string[] {
  return [
    ...LOCAL_WEB_NAMESPACES,
    ...domains.filter((domain) => !isReservedNamespace(domain)),
  ]
}

/**
 * Everything under `src/i18n` of one web app, plus the language switcher when
 * there is more than one language to switch between.
 */
export function generateWebI18nFiles(context: WebI18nContext): GeneratedFiles {
  const multilingual = context.locales.length > 1
  const readsHistory =
    context.kind === 'audience' &&
    hasHistory(context.audience, context.features)
  const showsNotices =
    context.kind === 'audience' &&
    hasNotices(context.audience, context.features)
  const written = [
    ...(readsHistory
      ? [
          'audit',
        ]
      : []),
    ...(showsNotices
      ? [
          'notification',
        ]
      : []),
  ]
  const domains = [
    ...written,
    ...context.domains.filter((domain) => !written.includes(domain)),
  ]
  const namespaces = [
    ...webNamespaces(domains),
    // A library's prefix, so no domain takes it: the words of the photo's refusals.
    ...(context.kind === 'audience'
      ? [
          'storage',
        ]
      : []),
  ]
  const copy: Partial<Record<string, CopyTree>> = {
    app: appCopy(
      context.kind,
      multilingual,
      context.audience ?? '',
      context.features,
    ),
    iam: copyFor(
      iamCopy(context.kind, context.audience ?? '', context.features),
      context.features,
    ),
    ...(readsHistory && {
      audit: copyFor(HISTORY_COPY, context.features),
    }),
    storage: STORAGE_COPY,
    ...(showsNotices && {
      notification: copyFor(NOTIFICATION_COPY, context.features),
    }),
  }
  const files: GeneratedFiles = {}

  for (const locale of context.locales) {
    for (const namespace of namespaces) {
      const source = copy[namespace]
      const messages = source ? project(source, locale) : domainMessages(locale)
      const isSignInAppIam = context.kind === 'auth' && namespace === 'iam'

      files[`src/i18n/${locale}/${namespace}/index.ts`] = isSignInAppIam
        ? renderSignInAppIam({
            baseLocale: context.baseLocale,
            locale,
            messages,
            scope: context.scope ?? '',
          })
        : renderNamespaceFile({
            baseLocale: context.baseLocale,
            locale,
            messages,
            namespace,
          })
    }

    files[`src/i18n/${locale}/index.ts`] = renderLocaleIndex({
      baseLocale: context.baseLocale,
      libraryMessages: true,
      locale,
      namespaces,
    })
  }

  files['src/i18n/index.ts'] = renderWebIndex(
    context.locales,
    context.baseLocale,
  )
  files['src/i18n/use-intl.d.ts'] = WEB_USE_INTL_D_TS

  return files
}

/** How the person takes the account the team opened: the ways of signing in the project has. */
const CLAIM_ACCOUNT: Copy = wordsWith(
  'sign_in_email_code',
  {
    de: 'Unser Team hat ein Konto für Sie angelegt. Öffnen Sie die App und melden Sie sich mit dieser E-Mail-Adresse an: Wir senden Ihnen einen Code.',
    en: 'Our team opened an account for you. Open the app and sign in with this e-mail address: we send you a code.',
    es: 'Nuestro equipo abrió una cuenta para ti. Abre la aplicación y entra con este correo: te enviamos un código.',
    fr: 'Notre équipe a ouvert un compte pour vous. Ouvrez l’application et connectez-vous avec cette adresse : nous vous envoyons un code.',
    it: 'Il nostro team ha aperto un account per te. Apri l’app e accedi con questo indirizzo email: ti inviamo un codice.',
    'pt-br':
      'Nossa equipe abriu uma conta para você. Abra o aplicativo e entre com este e-mail: enviamos um código.',
  },
  wordsWith(
    'sign_in_password',
    {
      de: 'Unser Team hat ein Konto für Sie angelegt. Öffnen Sie die App und wählen Sie „Passwort vergessen“, um Ihr erstes Passwort festzulegen.',
      en: 'Our team opened an account for you. Open the app and choose “Forgot your password” to set your first one.',
      es: 'Nuestro equipo abrió una cuenta para ti. Abre la aplicación y elige «Olvidé mi contraseña» para definir la primera.',
      fr: 'Notre équipe a ouvert un compte pour vous. Ouvrez l’application et choisissez « Mot de passe oublié » pour définir le premier.',
      it: 'Il nostro team ha aperto un account per te. Apri l’app e scegli «Password dimenticata» per impostare la prima.',
      'pt-br':
        'Nossa equipe abriu uma conta para você. Abra o aplicativo e escolha “Esqueci a senha” para definir a primeira.',
    },
    {
      de: 'Unser Team hat ein Konto für Sie angelegt. Öffnen Sie die App und melden Sie sich mit dem Anbieter an, bei dem Sie diese E-Mail-Adresse verwenden.',
      en: 'Our team opened an account for you. Open the app and sign in with the provider where you use this e-mail address.',
      es: 'Nuestro equipo abrió una cuenta para ti. Abre la aplicación y entra con el proveedor en el que usas este correo.',
      fr: 'Notre équipe a ouvert un compte pour vous. Ouvrez l’application et connectez-vous avec le fournisseur où vous utilisez cette adresse.',
      it: 'Il nostro team ha aperto un account per te. Apri l’app e accedi con il provider in cui usi questo indirizzo email.',
      'pt-br':
        'Nossa equipe abriu uma conta para você. Abra o aplicativo e entre com o provedor em que você usa este e-mail.',
    },
  ),
)

/**
 * The words of what IAM emails — a one-time code, a changed sign-in address
 * and an invitation (`iam.emails.*`, ICU) — in every locale the CLI writes.
 * Each e-mail is a title, a body (a name in bold through `<strong>`), what it
 * acts on and a muted note; `preview` is the line an inbox shows after the
 * subject.
 */
export const IAM_EMAIL_COPY: CopyTree = {
  emails: {
    code: wordsWith('email_proof', {
      body: {
        de: 'Verwenden Sie den Code unten, um fortzufahren. Er gilt einmal, für wenige Minuten.',
        en: 'Use the code below to continue. It works once, for a few minutes.',
        es: 'Usa el código de abajo para continuar. Sirve una vez, por pocos minutos.',
        fr: 'Utilisez le code ci-dessous pour continuer. Il sert une fois, pendant quelques minutes.',
        it: 'Usa il codice qui sotto per continuare. Vale una volta, per pochi minuti.',
        'pt-br':
          'Use o código abaixo para continuar. Ele vale uma vez, por poucos minutos.',
      },
      note: {
        de: 'Geben Sie diesen Code niemals weiter. Wenn Sie ihn nicht angefordert haben, ignorieren Sie diese E-Mail.',
        en: 'Never share this code. If you did not ask for it, ignore this e-mail.',
        es: 'No compartas este código. Si no lo pediste, ignora este correo.',
        fr: 'Ne partagez jamais ce code. Si vous ne l’avez pas demandé, ignorez cet e-mail.',
        it: 'Non condividere mai questo codice. Se non lo hai richiesto, ignora questa email.',
        'pt-br':
          'Não compartilhe este código. Se não foi você que pediu, ignore este e-mail.',
      },
      preview: {
        de: 'Hier ist Ihr Bestätigungscode. Er gilt einmal.',
        en: 'Your verification code is inside. It works once.',
        es: 'Dentro está tu código de verificación. Sirve una vez.',
        fr: 'Votre code de vérification est ici. Il sert une fois.',
        it: 'Qui trovi il tuo codice di verifica. Vale una volta.',
        'pt-br': 'Seu código de verificação está aqui. Ele vale uma vez.',
      },
      subject: {
        de: 'Ihr Code',
        en: 'Your code',
        es: 'Tu código',
        fr: 'Votre code',
        it: 'Il tuo codice',
        'pt-br': 'Seu código',
      },
      title: {
        de: 'Ihr Bestätigungscode',
        en: 'Your verification code',
        es: 'Tu código de verificación',
        fr: 'Votre code de vérification',
        it: 'Il tuo codice di verifica',
        'pt-br': 'Seu código de verificação',
      },
    }),
    customerAccount: wordsWith('customer_notice_email', {
      body: CLAIM_ACCOUNT,
      note: {
        de: 'Wenn Sie das nicht erwartet haben, können Sie diese E-Mail ignorieren.',
        en: 'If you were not expecting this, you can ignore this e-mail.',
        es: 'Si no lo esperabas, puedes ignorar este correo.',
        fr: 'Si vous ne vous y attendiez pas, vous pouvez ignorer cet e-mail.',
        it: 'Se non te lo aspettavi, puoi ignorare questa email.',
        'pt-br': 'Se você não esperava por isso, pode ignorar este e-mail.',
      },
      preview: {
        de: 'Ihr Konto wurde angelegt.',
        en: 'Your account was created.',
        es: 'Tu cuenta se creó.',
        fr: 'Votre compte a été créé.',
        it: 'Il tuo account è stato creato.',
        'pt-br': 'Sua conta foi criada.',
      },
      subject: {
        de: 'Ihr Konto ist bereit',
        en: 'Your account is ready',
        es: 'Tu cuenta está lista',
        fr: 'Votre compte est prêt',
        it: 'Il tuo account è pronto',
        'pt-br': 'Sua conta está pronta',
      },
      title: {
        de: 'Ihr Konto ist bereit',
        en: 'Your account is ready',
        es: 'Tu cuenta está lista',
        fr: 'Votre compte est prêt',
        it: 'Il tuo account è pronto',
        'pt-br': 'Sua conta está pronta',
      },
    }),
    emailChanged: wordsWith('email_proof', {
      body: {
        de: 'Ihr Konto wird jetzt mit <strong>{email}</strong> angemeldet.',
        en: 'Your account now signs in with <strong>{email}</strong>.',
        es: 'Tu cuenta ahora entra con <strong>{email}</strong>.',
        fr: 'Votre compte se connecte désormais avec <strong>{email}</strong>.',
        it: 'Ora accedi al tuo account con <strong>{email}</strong>.',
        'pt-br': 'Sua conta agora entra com <strong>{email}</strong>.',
      },
      note: {
        de: 'Wenn Sie das nicht waren, wenden Sie sich sofort an den Support.',
        en: 'If you did not ask for this, contact support now.',
        es: 'Si no lo pediste, contacta con soporte ahora.',
        fr: 'Si vous n’êtes pas à l’origine de ce changement, contactez le support immédiatement.',
        it: 'Se non hai richiesto tu questa modifica, contatta subito l’assistenza.',
        'pt-br': 'Se não foi você, fale com o suporte agora.',
      },
      preview: {
        de: 'Ihr Konto wird jetzt mit einer anderen Adresse angemeldet.',
        en: 'Your account now signs in with another address.',
        es: 'Tu cuenta ahora entra con otra dirección.',
        fr: 'Votre compte se connecte désormais avec une autre adresse.',
        it: 'Ora accedi al tuo account con un altro indirizzo.',
        'pt-br': 'Sua conta agora entra com outro endereço.',
      },
      subject: {
        de: 'Ihre Anmeldeadresse wurde geändert',
        en: 'Your sign-in email changed',
        es: 'Cambió el correo con que entras',
        fr: 'Votre adresse de connexion a changé',
        it: 'L’email con cui accedi è cambiata',
        'pt-br': 'O e-mail com que você entra mudou',
      },
      title: {
        de: 'Ihre E-Mail-Adresse zur Anmeldung wurde geändert',
        en: 'Your sign-in e-mail changed',
        es: 'Cambió tu correo de acceso',
        fr: 'Votre adresse e-mail de connexion a changé',
        it: 'La tua email di accesso è cambiata',
        'pt-br': 'Seu e-mail de acesso mudou',
      },
    }),
    invitation: wordsWith('invite_email', {
      action: {
        de: 'Einladung annehmen',
        en: 'Accept the invitation',
        es: 'Aceptar la invitación',
        fr: 'Accepter l’invitation',
        it: 'Accetta l’invito',
        'pt-br': 'Aceitar o convite',
      },
      body: {
        de: 'Sie wurden eingeladen, <strong>{organization}</strong> beizutreten. Nehmen Sie die Einladung an, um zu beginnen.',
        en: 'You were invited to join <strong>{organization}</strong>. Accept the invitation to get started.',
        es: 'Te invitaron a unirte a <strong>{organization}</strong>. Acepta la invitación para empezar.',
        fr: 'Vous avez reçu une invitation à rejoindre <strong>{organization}</strong>. Acceptez l’invitation pour commencer.',
        it: 'Hai ricevuto un invito a entrare in <strong>{organization}</strong>. Accetta l’invito per iniziare.',
        'pt-br':
          'Você foi convidado para entrar em <strong>{organization}</strong>. Aceite o convite para começar.',
      },
      note: {
        de: 'Wenn Sie diese Einladung nicht erwartet haben, können Sie diese E-Mail ignorieren.',
        en: 'If you were not expecting this invitation, you can ignore this e-mail.',
        es: 'Si no esperabas esta invitación, puedes ignorar este correo.',
        fr: 'Si vous n’attendiez pas cette invitation, vous pouvez ignorer cet e-mail.',
        it: 'Se non aspettavi questo invito, puoi ignorare questa email.',
        'pt-br': 'Se você não esperava este convite, pode ignorar este e-mail.',
      },
      preview: {
        de: 'Treten Sie {organization} bei.',
        en: 'Join {organization}.',
        es: 'Únete a {organization}.',
        fr: 'Rejoignez {organization}.',
        it: 'Entra in {organization}.',
        'pt-br': 'Entre em {organization}.',
      },
      subject: {
        de: 'Einladung zu {organization}',
        en: 'You are invited to {organization}',
        es: 'Te invitaron a {organization}',
        fr: 'Invitation à rejoindre {organization}',
        it: 'Invito a entrare in {organization}',
        'pt-br': 'Você foi convidado para {organization}',
      },
      title: {
        de: 'Sie haben eine Einladung',
        en: 'You have an invitation',
        es: 'Tienes una invitación',
        fr: 'Vous avez une invitation',
        it: 'Hai un invito',
        'pt-br': 'Você recebeu um convite',
      },
    }),
    newSignIn: wordsWith('notice_email', {
      body: {
        de: 'Es gab eine neue Anmeldung bei Ihrem Konto über <strong>{device}</strong>.',
        en: 'There was a new sign-in to your account from <strong>{device}</strong>.',
        es: 'Hubo un nuevo inicio de sesión en tu cuenta desde <strong>{device}</strong>.',
        fr: 'Une nouvelle connexion à votre compte a eu lieu depuis <strong>{device}</strong>.',
        it: 'C’è stato un nuovo accesso al tuo account da <strong>{device}</strong>.',
        'pt-br': 'Alguém entrou na sua conta por <strong>{device}</strong>.',
      },
      note: {
        de: 'Wenn Sie das waren, müssen Sie nichts tun. Andernfalls beenden Sie die Sitzung in den Einstellungen Ihres Kontos.',
        en: 'If it was you, there is nothing to do. If not, end the session in your account settings.',
        es: 'Si fuiste tú, no hace falta hacer nada. Si no, cierra la sesión en los ajustes de tu cuenta.',
        fr: 'Si c’était vous, vous n’avez rien à faire. Sinon, fermez la session dans les paramètres de votre compte.',
        it: 'Se eri tu, non devi fare nulla. Altrimenti chiudi la sessione nelle impostazioni del tuo account.',
        'pt-br':
          'Se foi você, não precisa fazer nada. Se não foi, encerre a sessão nas configurações da sua conta.',
      },
      preview: {
        de: 'Es gab eine neue Anmeldung bei Ihrem Konto.',
        en: 'There was a new sign-in to your account.',
        es: 'Hubo un nuevo inicio de sesión en tu cuenta.',
        fr: 'Une nouvelle connexion à votre compte a eu lieu.',
        it: 'C’è stato un nuovo accesso al tuo account.',
        'pt-br': 'Houve uma nova entrada na sua conta.',
      },
      subject: {
        de: 'Neue Anmeldung bei Ihrem Konto',
        en: 'New sign-in to your account',
        es: 'Nuevo inicio de sesión en tu cuenta',
        fr: 'Nouvelle connexion à votre compte',
        it: 'Nuovo accesso al tuo account',
        'pt-br': 'Nova entrada na sua conta',
      },
      title: {
        de: 'Neue Anmeldung',
        en: 'New sign-in',
        es: 'Nuevo inicio de sesión',
        fr: 'Nouvelle connexion',
        it: 'Nuovo accesso',
        'pt-br': 'Nova entrada',
      },
      unknownDevice: {
        de: 'ein unbekanntes Gerät',
        en: 'an unknown device',
        es: 'un dispositivo desconocido',
        fr: 'un appareil inconnu',
        it: 'un dispositivo sconosciuto',
        'pt-br': 'um aparelho desconhecido',
      },
    }),
    organizationSuspended: wordsWith(
      'company',
      wordsWith('notice_email', {
        body: {
          de: 'Der Zugang von <strong>{organization}</strong> wurde gesperrt. Bis zur Freigabe kann dort niemand arbeiten.',
          en: 'Access to <strong>{organization}</strong> was suspended. Nobody can work there until it is restored.',
          es: 'Se suspendió el acceso de <strong>{organization}</strong>. Nadie puede trabajar ahí hasta que se restablezca.',
          fr: 'L’accès de <strong>{organization}</strong> a été suspendu. Personne ne peut y travailler tant qu’il n’est pas rétabli.',
          it: 'L’accesso di <strong>{organization}</strong> è stato sospeso. Nessuno può lavorarci finché non viene ripristinato.',
          'pt-br':
            'O acesso de <strong>{organization}</strong> foi suspenso. Ninguém trabalha nela até a liberação.',
        },
        note: {
          de: 'Um den Zugang wiederherzustellen, wenden Sie sich an den Support.',
          en: 'To restore it, contact support.',
          es: 'Para restablecerlo, contacta con soporte.',
          fr: 'Pour le rétablir, contactez le support.',
          it: 'Per ripristinarlo, contatta l’assistenza.',
          'pt-br': 'Para liberar o acesso, fale com o suporte.',
        },
        preview: {
          de: 'Der Zugang Ihrer Organisation wurde gesperrt.',
          en: 'Access to your organization was suspended.',
          es: 'Se suspendió el acceso de tu organización.',
          fr: 'L’accès de votre organisation a été suspendu.',
          it: 'L’accesso della tua organizzazione è stato sospeso.',
          'pt-br': 'O acesso da sua organização foi suspenso.',
        },
        subject: {
          de: '{organization} wurde gesperrt',
          en: '{organization} was suspended',
          es: '{organization} se suspendió',
          fr: '{organization} a été suspendue',
          it: '{organization} è stata sospesa',
          'pt-br': '{organization} foi suspensa',
        },
        title: {
          de: 'Zugang gesperrt',
          en: 'Access suspended',
          es: 'Acceso suspendido',
          fr: 'Accès suspendu',
          it: 'Accesso sospeso',
          'pt-br': 'Acesso suspenso',
        },
      }),
    ),
    passwordChanged: wordsWith(
      'sign_in_password',
      wordsWith('notice_email', {
        body: {
          de: 'Das Passwort Ihres Kontos wurde gerade geändert.',
          en: 'The password of your account was just changed.',
          es: 'La contraseña de tu cuenta acaba de cambiar.',
          fr: 'Le mot de passe de votre compte vient d’être modifié.',
          it: 'La password del tuo account è appena stata cambiata.',
          'pt-br': 'A senha da sua conta acabou de ser alterada.',
        },
        note: {
          de: 'Wenn Sie das nicht waren, setzen Sie das Passwort sofort zurück und wenden Sie sich an den Support.',
          en: 'If it was not you, reset the password now and contact support.',
          es: 'Si no fuiste tú, restablece la contraseña ahora y contacta con soporte.',
          fr: 'Si ce n’était pas vous, réinitialisez le mot de passe immédiatement et contactez le support.',
          it: 'Se non eri tu, reimposta subito la password e contatta l’assistenza.',
          'pt-br':
            'Se não foi você, redefina a senha agora e fale com o suporte.',
        },
        preview: {
          de: 'Das Passwort Ihres Kontos wurde geändert.',
          en: 'The password of your account changed.',
          es: 'Cambió la contraseña de tu cuenta.',
          fr: 'Le mot de passe de votre compte a changé.',
          it: 'La password del tuo account è cambiata.',
          'pt-br': 'A senha da sua conta mudou.',
        },
        subject: {
          de: 'Ihr Passwort wurde geändert',
          en: 'Your password changed',
          es: 'Cambió tu contraseña',
          fr: 'Votre mot de passe a changé',
          it: 'La tua password è cambiata',
          'pt-br': 'Sua senha foi alterada',
        },
        title: {
          de: 'Passwort geändert',
          en: 'Password changed',
          es: 'Contraseña cambiada',
          fr: 'Mot de passe modifié',
          it: 'Password cambiata',
          'pt-br': 'Senha alterada',
        },
      }),
    ),
    phoneChanged: wordsWith(
      'email_proof',
      wordsWith('phone_proof', PHONE_CHANGED_EMAIL),
    ),
  },
}

// The invitation where nobody has a company: to the team that runs the product.
const TEAM_INVITATION_COPY: CopyTree = {
  body: {
    de: 'Sie wurden in das Team eingeladen. Nehmen Sie die Einladung an, um zu beginnen.',
    en: 'You were invited to join the team. Accept the invitation to get started.',
    es: 'Te invitaron a unirte al equipo. Acepta la invitación para empezar.',
    fr: 'Vous avez reçu une invitation à rejoindre l’équipe. Acceptez l’invitation pour commencer.',
    it: 'Hai ricevuto un invito a entrare nel team. Accetta l’invito per iniziare.',
    'pt-br':
      'Você foi convidado para entrar na equipe. Aceite o convite para começar.',
  },
  preview: {
    de: 'Treten Sie dem Team bei.',
    en: 'Join the team.',
    es: 'Únete al equipo.',
    fr: 'Rejoignez l’équipe.',
    it: 'Entra nel team.',
    'pt-br': 'Entre na equipe.',
  },
  subject: {
    de: 'Einladung in das Team',
    en: 'You are invited to the team',
    es: 'Te invitaron al equipo',
    fr: 'Invitation à rejoindre l’équipe',
    it: 'Invito a entrare nel team',
    'pt-br': 'Você foi convidado para a equipe',
  },
}

function iamEmailCopyOf(features: Features): CopyTree {
  const written = copyFor(IAM_EMAIL_COPY, features)

  if (features.has('company')) {
    return written
  }

  const emails = written.emails as CopyTree

  return {
    ...written,
    emails: {
      ...emails,
      ...(features.has('invite_email')
        ? {
            invitation: {
              ...(emails.invitation as CopyTree),
              ...TEAM_INVITATION_COPY,
            },
          }
        : {}),
    },
  }
}

/**
 * The words every e-mail's layout writes around its body
 * (`email.layout.*`, the keys `@turystack/nestjs-notifications` reads): the banner
 * that marks a message of any stage but prd a test (`{stage}` in upper case,
 * `{brand}`), the signature and the "do not reply" line.
 */
export const EMAIL_LAYOUT_COPY: CopyTree = {
  layout: {
    automatic: {
      de: 'Dies ist eine automatische Nachricht. Bitte antworten Sie nicht auf diese E-Mail.',
      en: 'This is an automatic message, please do not reply to this e-mail.',
      es: 'Este es un mensaje automático, no respondas a este correo.',
      fr: 'Ceci est un message automatique, merci de ne pas répondre à cet e-mail.',
      it: 'Questo è un messaggio automatico, non rispondere a questa email.',
      'pt-br': 'Esta é uma mensagem automática, não responda este e-mail.',
    },
    environment: {
      de: 'Testumgebung ({stage}): Diese E-Mail ist keine echte Mitteilung von {brand}.',
      en: 'Test environment ({stage}): this e-mail is not a real communication from {brand}.',
      es: 'Entorno de prueba ({stage}): este correo no es una comunicación real de {brand}.',
      fr: 'Environnement de test ({stage}) : cet e-mail n’est pas une vraie communication de {brand}.',
      it: 'Ambiente di test ({stage}): questa email non è una vera comunicazione di {brand}.',
      'pt-br':
        'Ambiente de teste ({stage}): este e-mail não é um comunicado real de {brand}.',
    },
    signature: {
      de: 'Das {brand}-Team',
      en: 'The {brand} team',
      es: 'El equipo de {brand}',
      fr: 'L’équipe {brand}',
      it: 'Il team {brand}',
      'pt-br': 'Equipe {brand}',
    },
  },
}

/**
 * The API's `src/i18n`: the locales a person can have, and no text.
 *
 * The API resolves the locale an account is stored with and queues each
 * notice; the workers translate and send it (`PRJ-23`).
 */
export function generateApiI18nFiles(context: {
  baseLocale: SupportedLocale
  locales: readonly SupportedLocale[]
}): GeneratedFiles {
  const entries = context.locales
    .map((locale) => {
      const identifier = localeIdentifier(locale)

      return identifier === locale
        ? `  ${locale}: {},`
        : `  ${quote(locale)}: {},`
    })
    .join('\n')

  return {
    'src/i18n/index.ts': `export const locales = ${literalList(context.locales)} as const

export const baseLocale = ${quote(context.baseLocale)}

/** Empty on purpose: the words of what is sent to a person are in \`apps/workers/src/i18n\`. */
export const messages = {
${entries}
}
`,
  }
}

/** The notices the API's E2E tests look for in the mailbox. */
const NOTICES_UNDER_TEST = [
  'organizationSuspended',
  'passwordChanged',
]

/**
 * The subjects those notices arrive with, in every locale: a notice is found
 * in the run's mailbox by its subject, and its words belong to the workers.
 */
export function generateNoticeSubjects(context: {
  features: Features
  locales: readonly SupportedLocale[]
}): GeneratedFiles {
  const reachesByEmail =
    context.features.has('notice_email') &&
    context.features.has('email_required')

  if (!reachesByEmail) {
    return {}
  }

  const emails = iamEmailCopyOf(context.features).emails as Record<
    string,
    {
      subject: Copy
    }
  >
  const entries = NOTICES_UNDER_TEST.filter((notice) => notice in emails).map(
    (notice) =>
      `  ${notice}: ${literalList(
        context.locales.map((locale) => emails[notice]?.subject[locale] ?? ''),
      ).replaceAll('\n', '\n  ')},`,
  )

  if (entries.length === 0) {
    return {}
  }

  return {
    'e2e/support/notice-subjects.constants.ts': `/** The subject of each notice, in every locale: the words of \`apps/workers/src/i18n\`. */
export const NOTICE_SUBJECTS = {
${entries.join('\n')}
} as const
`,
  }
}

/**
 * The workers' `src/i18n`, in the same layout as a web app's.
 *
 * The workers translate only what they send to a person — an email — so the
 * namespaces are `email`, the layout every e-mail wears, and `iam`, the words
 * of the e-mails IAM sends.
 */
export function generateWorkersI18nFiles(context: {
  baseLocale: SupportedLocale
  features: Features
  locales: readonly SupportedLocale[]
}): GeneratedFiles {
  const files: GeneratedFiles = {}
  const emailCopy = iamEmailCopyOf(context.features)

  for (const locale of context.locales) {
    files[`src/i18n/${locale}/email/index.ts`] = renderNamespaceFile({
      baseLocale: context.baseLocale,
      locale,
      messages: project(EMAIL_LAYOUT_COPY, locale),
      namespace: 'email',
    })
    files[`src/i18n/${locale}/iam/index.ts`] = renderNamespaceFile({
      baseLocale: context.baseLocale,
      locale,
      messages: project(emailCopy, locale),
      namespace: 'iam',
    })
    files[`src/i18n/${locale}/index.ts`] = renderLocaleIndex({
      baseLocale: context.baseLocale,
      locale,
      namespaces: [
        'email',
        'iam',
      ],
    })
  }

  const base = localeIdentifier(context.baseLocale)

  const imports = context.locales
    .map(
      (locale) =>
        `import ${localeIdentifier(locale)} from './${locale}/index.js'`,
    )
    .join('\n')
  const entries = context.locales
    .map((locale) => {
      const identifier = localeIdentifier(locale)

      return identifier === locale
        ? `  ${locale},`
        : `  ${quote(locale)}: ${identifier},`
    })
    .join('\n')

  files['src/i18n/index.ts'] = `${imports}

export const locales = ${literalList(context.locales)} as const

export const baseLocale = ${quote(context.baseLocale)}

export type Locale = (typeof locales)[number]

export type Messages = typeof ${base}

/** The workers bundle every locale: one object, keyed as \`locales\` spells them. */
export const messages = {
${entries}
}
`
  files['src/i18n/nestjs-i18n.d.ts'] =
    `import type { Messages } from './index.js'

declare module '@turystack/nestjs-i18n' {
  interface I18nRegistry {
    messages: Messages
  }
}
`
  files['src/i18n/use-intl.d.ts'] =
    `import type { Locale, Messages } from './index.js'

declare module 'use-intl/core' {
  interface AppConfig {
    Locale: Locale
    Messages: Messages
  }
}
`

  return files
}
