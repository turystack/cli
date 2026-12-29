import type { Features } from '../questions/features.js'
import type { Copy, CopyTree } from './i18n.js'
import { contactWords, wordsWhen, wordsWith } from './web-copy-conditions.js'

// turystack-proof:pattern-data — this file emits translations as source text.

export const PHONE_LABEL: Copy = {
  de: 'Telefon',
  en: 'Phone',
  es: 'Teléfono',
  fr: 'Téléphone',
  it: 'Telefono',
  'pt-br': 'Telefone',
}

export const PHONE_INVALID: Copy = {
  de: 'Geben Sie eine gültige Telefonnummer mit Vorwahl ein.',
  en: 'Enter a valid phone number, with its area code.',
  es: 'Introduce un teléfono válido, con su prefijo.',
  fr: 'Saisissez un numéro de téléphone valide.',
  it: 'Inserisci un numero di telefono valido.',
  'pt-br': 'Informe um telefone válido, com DDD.',
}

/** A number as it is typed beside the country: what the placeholder shows. */
export const PHONE_PLACEHOLDER: Copy = {
  de: '1512 3456789',
  en: '201 555 0123',
  es: '612 34 56 78',
  fr: '6 12 34 56 78',
  it: '312 345 6789',
  'pt-br': '11 99887-7665',
}

/** The rule a code hides: six digits, from the contact it went to, good for a few minutes. */
export const CODE_HINT: Copy = contactWords({
  both: {
    de: 'Die 6 Ziffern, die wir Ihnen gesendet haben. Sie gelten einige Minuten.',
    en: 'The 6 digits we sent you. It is good for a few minutes.',
    es: 'Los 6 dígitos que te enviamos. Vale por unos minutos.',
    fr: 'Les 6 chiffres que nous vous avons envoyés. Ils sont valables quelques minutes.',
    it: 'Le 6 cifre che ti abbiamo inviato. Valgono pochi minuti.',
    'pt-br': 'Os 6 dígitos que enviamos para você. Vale por poucos minutos.',
  },
  email: {
    de: 'Die 6 Ziffern, die wir Ihnen per E-Mail gesendet haben. Sie gelten einige Minuten.',
    en: 'The 6 digits we emailed you. It is good for a few minutes.',
    es: 'Los 6 dígitos que te enviamos por correo. Vale por unos minutos.',
    fr: 'Les 6 chiffres envoyés par e-mail. Ils sont valables quelques minutes.',
    it: 'Le 6 cifre che ti abbiamo inviato via email. Valgono pochi minuti.',
    'pt-br': 'Os 6 dígitos que enviamos por e-mail. Vale por poucos minutos.',
  },
  phone: {
    de: 'Die 6 Ziffern, die wir Ihnen per WhatsApp gesendet haben. Sie gelten einige Minuten.',
    en: 'The 6 digits we sent you on WhatsApp. It is good for a few minutes.',
    es: 'Los 6 dígitos que te enviamos por WhatsApp. Vale por unos minutos.',
    fr: 'Les 6 chiffres envoyés sur WhatsApp. Ils sont valables quelques minutes.',
    it: 'Le 6 cifre che ti abbiamo inviato su WhatsApp. Valgono pochi minuti.',
    'pt-br':
      'Os 6 dígitos que enviamos pelo WhatsApp. Vale por poucos minutos.',
  },
})

/** What to do when the code of a dialog does not arrive. */
export const CODE_TIP: Copy = contactWords({
  both: {
    de: 'Nicht angekommen? Warten Sie einen Moment und fordern Sie einen neuen an. Der Code gilt einmal, für wenige Minuten.',
    en: 'Not there? Wait a moment, then ask for a new one. The code works once, for a few minutes.',
    es: '¿No llegó? Espera un momento y pide otro. El código sirve una vez, por pocos minutos.',
    fr: 'Rien reçu ? Patientez un instant, puis demandez-en un autre. Le code sert une fois, pendant quelques minutes.',
    it: 'Non è arrivato? Aspetta un momento e chiedine un altro. Il codice vale una volta, per pochi minuti.',
    'pt-br':
      'Não chegou? Espere um instante e peça outro. O código vale uma vez, por poucos minutos.',
  },
  email: {
    de: 'Nicht angekommen? Sehen Sie im Spam-Ordner nach. Der Code gilt einmal, für wenige Minuten.',
    en: 'Not there? Check your spam folder. The code works once, for a few minutes.',
    es: '¿No llegó? Revisa la carpeta de spam. El código sirve una vez, por pocos minutos.',
    fr: 'Rien reçu ? Vérifiez vos spams. Le code sert une fois, pendant quelques minutes.',
    it: 'Non è arrivato? Controlla la cartella spam. Il codice vale una volta, per pochi minuti.',
    'pt-br':
      'Não chegou? Confira a caixa de spam. O código vale uma vez, por poucos minutos.',
  },
  phone: {
    de: 'Nicht angekommen? Warten Sie einen Moment und fordern Sie einen neuen an. Der Code gilt einmal, für wenige Minuten.',
    en: 'Not there? Wait a moment, then ask for a new one. The code works once, for a few minutes.',
    es: '¿No llegó? Espera un momento y pide otro. El código sirve una vez, por pocos minutos.',
    fr: 'Rien reçu ? Patientez un instant, puis demandez-en un autre. Le code sert une fois, pendant quelques minutes.',
    it: 'Non è arrivato? Aspetta un momento e chiedine un altro. Il codice vale una volta, per pochi minuti.',
    'pt-br':
      'Não chegou? Espere um instante e peça outro. O código vale uma vez, por poucos minutos.',
  },
})

export const CHANGE_EMAIL: Copy = {
  de: 'Andere E-Mail-Adresse verwenden',
  en: 'Use another email',
  es: 'Usar otro correo',
  fr: 'Utiliser une autre adresse e-mail',
  it: 'Usa un’altra email',
  'pt-br': 'Usar outro e-mail',
}

export const CHANGE_IDENTIFIER: Copy = contactWords({
  both: {
    de: 'Anderen Kontakt verwenden',
    en: 'Use another contact',
    es: 'Usar otro contacto',
    fr: 'Utiliser un autre contact',
    it: 'Usa un altro contatto',
    'pt-br': 'Usar outro contato',
  },
  email: {
    de: 'Andere E-Mail-Adresse verwenden',
    en: 'Use another email',
    es: 'Usar otro correo',
    fr: 'Utiliser une autre adresse e-mail',
    it: 'Usa un’altra email',
    'pt-br': 'Usar outro e-mail',
  },
  phone: {
    de: 'Andere Nummer verwenden',
    en: 'Use another number',
    es: 'Usar otro número',
    fr: 'Utiliser un autre numéro',
    it: 'Usa un altro numero',
    'pt-br': 'Usar outro número',
  },
})

export const PHONE_COPY: CopyTree = {
  invalid: PHONE_INVALID,
  label: PHONE_LABEL,
  placeholder: PHONE_PLACEHOLDER,
}

/** `{email}` where the words name an address, `{identifier}` where they may name a number. */
function namingIdentifier(words: Copy): Copy {
  return Object.fromEntries(
    Object.entries(words).map(([locale, text]) => [
      locale,
      text.replaceAll('{email}', '{identifier}'),
    ]),
  ) as Copy
}

/** Words about the contact typed: its parameter is named after what it may hold. */
export function identifierWords(words: Copy): Copy {
  const naming = namingIdentifier(words)

  return contactWords({
    both: naming,
    email: words,
    phone: naming,
  })
}

/** The contacts a code that signs a person in goes to. */
const CODE_CONTACTS = {
  email: 'sign_in_email_code',
  phone: 'sign_in_phone_code',
} as const

/** The contacts a person may type to say whose account it is. */
const TYPED_CONTACTS = {
  email: 'identify_email',
  phone: 'identify_phone',
} as const

export const CODE_SIGN_IN_DESCRIPTION: Copy = contactWords(
  {
    both: {
      de: 'Wir senden Ihnen einen Code zum Anmelden, per WhatsApp oder E-Mail.',
      en: 'We will send you a code that signs you in, on WhatsApp or by email.',
      es: 'Te enviaremos un código para iniciar sesión, por WhatsApp o por correo.',
      fr: 'Nous vous enverrons un code de connexion, sur WhatsApp ou par e-mail.',
      it: 'Ti invieremo un codice per accedere, su WhatsApp o via email.',
      'pt-br':
        'Enviaremos um código para você entrar, pelo WhatsApp ou por e-mail.',
    },
    email: {
      de: 'Wir senden Ihnen per E-Mail einen Code zum Anmelden.',
      en: 'We will email you a code that signs you in.',
      es: 'Te enviaremos por correo un código para iniciar sesión.',
      fr: 'Nous vous enverrons par e-mail un code de connexion.',
      it: 'Ti invieremo via email un codice per accedere.',
      'pt-br': 'Enviaremos por e-mail um código para você entrar.',
    },
    phone: {
      de: 'Wir senden Ihnen per WhatsApp einen Code zum Anmelden.',
      en: 'We will send you a code on WhatsApp that signs you in.',
      es: 'Te enviaremos por WhatsApp un código para iniciar sesión.',
      fr: 'Nous vous enverrons sur WhatsApp un code de connexion.',
      it: 'Ti invieremo su WhatsApp un codice per accedere.',
      'pt-br': 'Enviaremos pelo WhatsApp um código para você entrar.',
    },
  },
  CODE_CONTACTS,
)

export const RESET_DESCRIPTION: Copy = contactWords({
  both: {
    de: 'Wir senden Ihnen einen Code, damit Sie ein neues Passwort wählen können.',
    en: 'We will send you a code to choose a new password.',
    es: 'Te enviaremos un código para elegir una contraseña nueva.',
    fr: 'Nous vous enverrons un code pour choisir un nouveau mot de passe.',
    it: 'Ti invieremo un codice per scegliere una nuova password.',
    'pt-br': 'Enviaremos um código para você escolher uma nova senha.',
  },
  email: {
    de: 'Wir senden Ihnen per E-Mail einen Code, damit Sie ein neues Passwort wählen können.',
    en: 'We will email you a code to choose a new password.',
    es: 'Te enviaremos por correo un código para elegir una contraseña nueva.',
    fr: 'Nous vous enverrons par e-mail un code pour choisir un nouveau mot de passe.',
    it: 'Ti invieremo via email un codice per scegliere una nuova password.',
    'pt-br':
      'Enviaremos por e-mail um código para você escolher uma nova senha.',
  },
  phone: {
    de: 'Wir senden Ihnen per WhatsApp einen Code, damit Sie ein neues Passwort wählen können.',
    en: 'We will send you a code on WhatsApp to choose a new password.',
    es: 'Te enviaremos por WhatsApp un código para elegir una contraseña nueva.',
    fr: 'Nous vous enverrons sur WhatsApp un code pour choisir un nouveau mot de passe.',
    it: 'Ti invieremo su WhatsApp un codice per scegliere una nuova password.',
    'pt-br':
      'Enviaremos pelo WhatsApp um código para você escolher uma nova senha.',
  },
})

const PASSWORD_SIGN_IN_DESCRIPTION: Copy = contactWords(
  {
    both: {
      de: 'Geben Sie Ihre Telefonnummer oder E-Mail-Adresse und Ihr Passwort ein, um fortzufahren.',
      en: 'Enter your phone or email, and your password, to continue.',
      es: 'Introduce tu teléfono o tu correo electrónico y tu contraseña para continuar.',
      fr: 'Saisissez votre numéro de téléphone ou votre adresse e-mail et votre mot de passe pour continuer.',
      it: 'Inserisci telefono o email e password per continuare.',
      'pt-br': 'Informe seu telefone ou e-mail e sua senha para continuar.',
    },
    email: {
      de: 'Geben Sie Ihre E-Mail-Adresse und Ihr Passwort ein, um fortzufahren.',
      en: 'Enter your email and password to continue.',
      es: 'Introduce tu correo electrónico y tu contraseña para continuar.',
      fr: 'Saisissez votre adresse e-mail et votre mot de passe pour continuer.',
      it: 'Inserisci email e password per continuare.',
      'pt-br': 'Informe seu e-mail e sua senha para continuar.',
    },
    phone: {
      de: 'Geben Sie Ihre Telefonnummer und Ihr Passwort ein, um fortzufahren.',
      en: 'Enter your phone and password to continue.',
      es: 'Introduce tu teléfono y tu contraseña para continuar.',
      fr: 'Saisissez votre numéro de téléphone et votre mot de passe pour continuer.',
      it: 'Inserisci telefono e password per continuare.',
      'pt-br': 'Informe seu telefone e sua senha para continuar.',
    },
  },
  TYPED_CONTACTS,
)

/** With neither a password nor a code, the providers' buttons are the whole screen. */
const PROVIDER_SIGN_IN_DESCRIPTION: Copy = {
  de: 'Wählen Sie das Konto, mit dem Sie sich anmelden.',
  en: 'Choose the account you sign in with.',
  es: 'Elige la cuenta con la que inicias sesión.',
  fr: 'Choisissez le compte avec lequel vous connecter.',
  it: 'Scegli l’account con cui accedere.',
  'pt-br': 'Escolha a conta com que você entra.',
}

export const SIGN_IN_DESCRIPTION: Copy = wordsWith(
  'sign_in_password',
  PASSWORD_SIGN_IN_DESCRIPTION,
  wordsWith(
    'sign_in_code',
    CODE_SIGN_IN_DESCRIPTION,
    PROVIDER_SIGN_IN_DESCRIPTION,
  ),
)

export const SIGN_IN_USE_CODE: Copy = contactWords(
  {
    both: {
      de: 'Anmeldecode erhalten',
      en: 'Get a sign-in code',
      es: 'Recibir un código',
      fr: 'Recevoir un code',
      it: 'Ricevi un codice',
      'pt-br': 'Receber um código',
    },
    email: {
      de: 'Anmeldecode per E-Mail erhalten',
      en: 'Email me a sign-in code',
      es: 'Envíame un código por correo',
      fr: 'Recevoir un code par e-mail',
      it: 'Ricevi un codice via email',
      'pt-br': 'Receber um código por e-mail',
    },
    phone: {
      de: 'Anmeldecode per WhatsApp erhalten',
      en: 'Get a sign-in code on WhatsApp',
      es: 'Recibir un código por WhatsApp',
      fr: 'Recevoir un code sur WhatsApp',
      it: 'Ricevi un codice su WhatsApp',
      'pt-br': 'Receber um código pelo WhatsApp',
    },
  },
  CODE_CONTACTS,
)

export const INVITATION_USE_CODE: Copy = contactWords({
  both: {
    de: 'Stattdessen einen Code erhalten',
    en: 'Get a code instead',
    es: 'Recibir un código en su lugar',
    fr: 'Recevoir plutôt un code',
    it: 'Ricevi invece un codice',
    'pt-br': 'Receber um código',
  },
  email: {
    de: 'Stattdessen einen Code per E-Mail erhalten',
    en: 'Email me a code instead',
    es: 'Envíame un código en su lugar',
    fr: 'Recevoir plutôt un code par e-mail',
    it: 'Ricevi invece un codice via email',
    'pt-br': 'Receber um código por e-mail',
  },
  phone: {
    de: 'Stattdessen einen Code per WhatsApp erhalten',
    en: 'Get a code on WhatsApp instead',
    es: 'Recibir un código por WhatsApp',
    fr: 'Recevoir plutôt un code sur WhatsApp',
    it: 'Ricevi invece un codice su WhatsApp',
    'pt-br': 'Receber um código pelo WhatsApp',
  },
})

/** Which contact a person signs in with, where they may hold either: the switch and its fields. */
export function identifierCopy(email: CopyTree): CopyTree {
  return wordsWith('phone_proof', {
    email: wordsWith('identify_email', email),
    label: wordsWhen(
      (features) =>
        features.has('identify_email') && features.has('identify_phone'),
      {
        de: 'Anmelden mit',
        en: 'Sign in with',
        es: 'Entrar con',
        fr: 'Se connecter avec',
        it: 'Accedi con',
        'pt-br': 'Entrar com',
      },
    ),
    phone: wordsWith('identify_phone', PHONE_COPY),
  })
}

const CHANGE_DETAILS: Copy = {
  de: 'Angaben ändern',
  en: 'Change my details',
  es: 'Cambiar mis datos',
  fr: 'Modifier mes informations',
  it: 'Modifica i miei dati',
  'pt-br': 'Alterar meus dados',
}

/** The step that proves the contacts of a new account, before it exists. */
export const SIGN_UP_CODE_COPY: CopyTree = wordsWith('contact_code', {
  back: CHANGE_DETAILS,
  description: {
    de: 'Bestätigen Sie, dass Sie es sind, um Ihr Konto zu erstellen.',
    en: 'Confirm it is you to create your account.',
    es: 'Confirma que eres tú para crear tu cuenta.',
    fr: 'Confirmez votre identité pour créer votre compte.',
    it: 'Conferma la tua identità per creare il tuo account.',
    'pt-br': 'Confirme que é você para criar sua conta.',
  },
  email: wordsWhen(
    (features) =>
      features.has('sign_up_email_code') ||
      features.has('invitation_email_code'),
    {
      de: 'Code aus der E-Mail',
      en: 'Email code',
      es: 'Código del correo',
      fr: 'Code reçu par e-mail',
      it: 'Codice ricevuto via email',
      'pt-br': 'Código do e-mail',
    },
  ),
  invalid: {
    de: 'Geben Sie die sechs Ziffern des Codes ein.',
    en: 'Enter the six digits of the code.',
    es: 'Introduce los seis dígitos del código.',
    fr: 'Saisissez les six chiffres du code.',
    it: 'Inserisci le sei cifre del codice.',
    'pt-br': 'Informe os seis dígitos do código.',
  },
  phone: wordsWith('sign_up_phone_code', {
    de: 'WhatsApp-Code',
    en: 'WhatsApp code',
    es: 'Código de WhatsApp',
    fr: 'Code WhatsApp',
    it: 'Codice WhatsApp',
    'pt-br': 'Código do WhatsApp',
  }),
  placeholder: {
    de: '000000',
    en: '000000',
    es: '000000',
    fr: '000000',
    it: '000000',
    'pt-br': '000000',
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
  sentTo: {
    de: 'Gesendet an {contact}. Er gilt einige Minuten.',
    en: 'Sent to {contact}. It is good for a few minutes.',
    es: 'Enviado a {contact}. Vale por unos minutos.',
    fr: 'Envoyé à {contact}. Il est valable quelques minutes.',
    it: 'Inviato a {contact}. Vale pochi minuti.',
    'pt-br': 'Enviado para {contact}. Vale por poucos minutos.',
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
    de: 'Code eingeben',
    en: 'Enter the code',
    es: 'Escribe el código',
    fr: 'Saisissez le code',
    it: 'Inserisci il codice',
    'pt-br': 'Digite o código',
  },
})

/** The phone of an account being opened, where the step before could not ask it. */
export const ACCOUNT_PHONE_COPY: CopyTree = wordsWith('phone_required', {
  back: CHANGE_DETAILS,
  description: {
    de: 'Noch ein Schritt: die Telefonnummer Ihres neuen Kontos.',
    en: 'One more step: the phone of your new account.',
    es: 'Un paso más: el teléfono de tu cuenta nueva.',
    fr: 'Encore une étape : le téléphone de votre nouveau compte.',
    it: 'Ancora un passo: il telefono del tuo nuovo account.',
    'pt-br': 'Só mais um passo: o telefone da sua conta nova.',
  },
  invalid: PHONE_INVALID,
  label: PHONE_LABEL,
  placeholder: PHONE_PLACEHOLDER,
  submit: {
    de: 'Weiter',
    en: 'Continue',
    es: 'Continuar',
    fr: 'Continuer',
    it: 'Continua',
    'pt-br': 'Continuar',
  },
  title: {
    de: 'Ihre Telefonnummer',
    en: 'Your phone',
    es: 'Tu teléfono',
    fr: 'Votre téléphone',
    it: 'Il tuo telefono',
    'pt-br': 'Seu telefone',
  },
})

/** The address of an account opened by an invitation that arrived at a phone. */
export const ACCOUNT_EMAIL_COPY: CopyTree = wordsWith('invitation_email', {
  back: CHANGE_DETAILS,
  invalid: {
    de: 'Geben Sie eine gültige E-Mail-Adresse ein.',
    en: 'Enter a valid e-mail.',
    es: 'Introduce un correo válido.',
    fr: 'Saisissez une adresse e-mail valide.',
    it: 'Inserisci un’email valida.',
    'pt-br': 'Informe um e-mail válido.',
  },
  label: {
    de: 'E-Mail-Adresse',
    en: 'E-mail',
    es: 'Correo',
    fr: 'Adresse e-mail',
    it: 'Email',
    'pt-br': 'E-mail',
  },
  placeholder: {
    de: 'name@beispiel.de',
    en: 'name@example.com',
    es: 'nombre@ejemplo.com',
    fr: 'nom@exemple.fr',
    it: 'nome@esempio.it',
    'pt-br': 'nome@exemplo.com.br',
  },
  submit: {
    de: 'Weiter',
    en: 'Continue',
    es: 'Continuar',
    fr: 'Continuer',
    it: 'Continua',
    'pt-br': 'Continuar',
  },
})

/** The contact a list says is verified or not: the address, where every account has one to prove. */
export function verifiedContactOf(features: Features): 'email' | 'phone' {
  return !features.has('phone_proof') ||
    (features.has('email_proof') && features.has('email_required'))
    ? 'email'
    : 'phone'
}

/** What a person signs in with when the screen opens: a contact the sign-up already proved. */
export function signInContactOf(features: Features): 'email' | 'phone' {
  const emailProvedLater =
    features.has('email_verification') && features.has('sign_up_phone_code')

  if (features.has('identify_email') !== features.has('identify_phone')) {
    return features.has('identify_email') ? 'email' : 'phone'
  }

  return emailProvedLater ? 'phone' : verifiedContactOf(features)
}

/** Words about that contact. */
export function verifiedContactWords(words: {
  email: Copy
  phone: Copy
}): Copy {
  return wordsWhen(
    (features) => verifiedContactOf(features) === 'email',
    words.email,
    words.phone,
  )
}

const holdsUnproved = (features: Features) =>
  (features.has('email') && !features.has('email_proof')) ||
  (features.has('phone') && !features.has('phone_proof'))

/** The proved phone of the profile: the dialog that moves the account to another number. */
export const PROFILE_PHONE_COPY: CopyTree = wordsWith('phone_proof', {
  dialog: {
    de: 'Ihr Konto wechselt zur neuen Nummer, sobald Sie sie mit einem Code per WhatsApp bestätigen.',
    en: 'Your account moves to the new number once you confirm it with a code on WhatsApp.',
    es: 'Tu cuenta pasa al nuevo número cuando lo confirmas con un código por WhatsApp.',
    fr: 'Votre compte passe au nouveau numéro dès que vous le confirmez avec un code sur WhatsApp.',
    it: 'Il tuo account passa al nuovo numero quando lo confermi con un codice su WhatsApp.',
    'pt-br':
      'Sua conta passa para o novo número quando você o confirma com um código no WhatsApp.',
  },
  highlights: {
    codes: {
      de: 'Codes gehen an das WhatsApp der neuen Nummer',
      en: 'Codes go to the WhatsApp of the new number',
      es: 'Los códigos van al WhatsApp del nuevo número',
      fr: 'Les codes vont au WhatsApp du nouveau numéro',
      it: 'I codici vanno al WhatsApp del nuovo numero',
      'pt-br': 'Os códigos vão para o WhatsApp do novo número',
    },
    signIn: {
      de: 'Ab dann melden Sie sich mit der neuen Nummer an',
      en: 'You sign in with the new number from then on',
      es: 'Desde entonces inicias sesión con el nuevo número',
      fr: 'Vous vous connectez ensuite avec le nouveau numéro',
      it: 'Da quel momento accedi con il nuovo numero',
      'pt-br': 'A partir daí você entra com o novo número',
    },
  },
  invalid: PHONE_INVALID,
  newLabel: {
    de: 'Neue Telefonnummer',
    en: 'New phone',
    es: 'Nuevo teléfono',
    fr: 'Nouveau téléphone',
    it: 'Nuovo telefono',
    'pt-br': 'Novo telefone',
  },
  notChanged: {
    de: 'Ihre Telefonnummer wurde nicht geändert',
    en: 'Your phone was not changed',
    es: 'Tu teléfono no se cambió',
    fr: 'Votre téléphone n’a pas été modifié',
    it: 'Il tuo telefono non è stato modificato',
    'pt-br': 'Seu telefone não foi alterado',
  },
  notSent: {
    de: 'Der Code wurde nicht gesendet',
    en: 'The code was not sent',
    es: 'El código no se envió',
    fr: 'Le code n’a pas été envoyé',
    it: 'Il codice non è stato inviato',
    'pt-br': 'O código não foi enviado',
  },
  placeholder: PHONE_PLACEHOLDER,
  saved: {
    de: 'Ihre Telefonnummer wurde geändert',
    en: 'Your phone was changed',
    es: 'Tu teléfono se cambió',
    fr: 'Votre téléphone a été modifié',
    it: 'Il tuo telefono è stato modificato',
    'pt-br': 'Seu telefone foi alterado',
  },
  savedDescription: {
    de: 'Melden Sie sich ab jetzt damit an.',
    en: 'Sign in with it from now on.',
    es: 'Inicia sesión con él desde ahora.',
    fr: 'Connectez-vous avec lui désormais.',
    it: 'Da ora accedi con questo.',
    'pt-br': 'Entre com ele a partir de agora.',
  },
  submit: {
    de: 'Telefonnummer ändern',
    en: 'Change phone',
    es: 'Cambiar teléfono',
    fr: 'Modifier le téléphone',
    it: 'Modifica telefono',
    'pt-br': 'Alterar telefone',
  },
  title: {
    de: 'Ändern Sie Ihre Telefonnummer',
    en: 'Change your phone',
    es: 'Cambia tu teléfono',
    fr: 'Modifiez votre téléphone',
    it: 'Modifica il tuo telefono',
    'pt-br': 'Altere seu telefone',
  },
})

/** The contact nothing proves, the email or the phone: saved as it is typed. */
export const PROFILE_CONTACT_COPY: CopyTree = wordsWhen(holdsUnproved, {
  cancel: {
    de: 'Abbrechen',
    en: 'Cancel',
    es: 'Cancelar',
    fr: 'Annuler',
    it: 'Annulla',
    'pt-br': 'Cancelar',
  },
  dialog: wordsWith(
    'phone_proof',
    {
      de: 'Unter dieser Adresse erreichen wir Sie.',
      en: 'The address we reach you at.',
      es: 'La dirección en que te contactamos.',
      fr: 'L’adresse à laquelle nous vous joignons.',
      it: 'L’indirizzo a cui ti contattiamo.',
      'pt-br': 'O endereço em que falamos com você.',
    },
    {
      de: 'Über diese Nummer erreichen wir Sie.',
      en: 'The number we reach you at.',
      es: 'El número en que te contactamos.',
      fr: 'Le numéro auquel nous vous joignons.',
      it: 'Il numero a cui ti contattiamo.',
      'pt-br': 'O número em que falamos com você.',
    },
  ),
  invalid: wordsWith(
    'phone_proof',
    {
      de: 'Geben Sie eine gültige E-Mail-Adresse ein.',
      en: 'Enter a valid email.',
      es: 'Escribe un correo válido.',
      fr: 'Saisissez une adresse e-mail valide.',
      it: 'Inserisci un’email valida.',
      'pt-br': 'Informe um e-mail válido.',
    },
    PHONE_INVALID,
  ),
  notSaved: wordsWith(
    'phone_proof',
    {
      de: 'Ihre E-Mail-Adresse wurde nicht gespeichert',
      en: 'Your email was not saved',
      es: 'Tu correo no se guardó',
      fr: 'Votre adresse e-mail n’a pas été enregistrée',
      it: 'La tua email non è stata salvata',
      'pt-br': 'Seu e-mail não foi salvo',
    },
    {
      de: 'Ihre Telefonnummer wurde nicht gespeichert',
      en: 'Your phone was not saved',
      es: 'Tu teléfono no se guardó',
      fr: 'Votre téléphone n’a pas été enregistré',
      it: 'Il tuo telefono non è stato salvato',
      'pt-br': 'Seu telefone não foi salvo',
    },
  ),
  placeholder: wordsWith(
    'phone_proof',
    {
      de: 'anna@acme.com',
      en: 'jane@acme.com',
      es: 'ana@acme.es',
      fr: 'anne@acme.com',
      it: 'anna@acme.com',
      'pt-br': 'ana@acme.com.br',
    },
    PHONE_PLACEHOLDER,
  ),
  saved: wordsWith(
    'phone_proof',
    {
      de: 'Ihre E-Mail-Adresse wurde gespeichert',
      en: 'Your email was saved',
      es: 'Tu correo se guardó',
      fr: 'Votre adresse e-mail a été enregistrée',
      it: 'La tua email è stata salvata',
      'pt-br': 'Seu e-mail foi salvo',
    },
    {
      de: 'Ihre Telefonnummer wurde gespeichert',
      en: 'Your phone was saved',
      es: 'Tu teléfono se guardó',
      fr: 'Votre téléphone a été enregistré',
      it: 'Il tuo telefono è stato salvato',
      'pt-br': 'Seu telefone foi salvo',
    },
  ),
  submit: {
    de: 'Speichern',
    en: 'Save',
    es: 'Guardar',
    fr: 'Enregistrer',
    it: 'Salva',
    'pt-br': 'Salvar',
  },
  title: wordsWith(
    'phone_proof',
    {
      de: 'Ihre E-Mail-Adresse',
      en: 'Your email',
      es: 'Tu correo',
      fr: 'Votre adresse e-mail',
      it: 'La tua email',
      'pt-br': 'Seu e-mail',
    },
    {
      de: 'Ihre Telefonnummer',
      en: 'Your phone',
      es: 'Tu teléfono',
      fr: 'Votre téléphone',
      it: 'Il tuo telefono',
      'pt-br': 'Seu telefone',
    },
  ),
})

/** What a contact the person may go without says while it is empty. */
export const CONTACT_EMPTY: Copy = wordsWhen(
  (features) =>
    (features.has('email') && !features.has('email_required')) ||
    (features.has('phone') && !features.has('phone_required')),
  {
    de: 'Nicht hinterlegt',
    en: 'Not added',
    es: 'Sin añadir',
    fr: 'Non renseigné',
    it: 'Non inserito',
    'pt-br': 'Não informado',
  },
)

/** The codes about a contact, in the words of the contacts the project has. */
export const CONTACT_ERRORS: CopyTree = {
  already_registered: contactWords({
    both: {
      de: 'Für diese E-Mail-Adresse oder Telefonnummer gibt es bereits ein Konto.',
      en: 'An account already exists for this email or phone.',
      es: 'Ya existe una cuenta con este correo o teléfono.',
      fr: 'Un compte existe déjà avec cette adresse e-mail ou ce téléphone.',
      it: 'Esiste già un account con questa email o questo telefono.',
      'pt-br': 'Já existe uma conta com este e-mail ou telefone.',
    },
    email: {
      de: 'Für diese E-Mail-Adresse gibt es bereits ein Konto.',
      en: 'An account already exists for this email.',
      es: 'Ya existe una cuenta con este correo electrónico.',
      fr: 'Un compte existe déjà avec cette adresse e-mail.',
      it: 'Esiste già un account con questa email.',
      'pt-br': 'Já existe uma conta com este e-mail.',
    },
    phone: {
      de: 'Für diese Telefonnummer gibt es bereits ein Konto.',
      en: 'An account already exists for this phone.',
      es: 'Ya existe una cuenta con este teléfono.',
      fr: 'Un compte existe déjà avec ce téléphone.',
      it: 'Esiste già un account con questo telefono.',
      'pt-br': 'Já existe uma conta com este telefone.',
    },
  }),
  email_taken: wordsWith('email', {
    de: 'Diese E-Mail-Adresse gehört zu einem anderen Konto.',
    en: 'This email belongs to another account.',
    es: 'Este correo pertenece a otra cuenta.',
    fr: 'Cette adresse e-mail appartient à un autre compte.',
    it: 'Questa email appartiene a un altro account.',
    'pt-br': 'Este e-mail pertence a outra conta.',
  }),
  email_unchanged: wordsWith('email_proof', {
    de: 'Das ist bereits Ihre E-Mail-Adresse.',
    en: 'This is already your email.',
    es: 'Este ya es tu correo.',
    fr: 'C’est déjà votre adresse e-mail.',
    it: 'Questa è già la tua email.',
    'pt-br': 'Este já é o seu e-mail.',
  }),
  invalid_credentials: wordsWith(
    'sign_in_password',
    contactWords(
      {
        both: {
          de: 'Kontakt oder Passwort ist falsch.',
          en: 'Contact or password is incorrect.',
          es: 'El contacto o la contraseña son incorrectos.',
          fr: 'Le contact ou le mot de passe est incorrect.',
          it: 'Contatto o password non corretti.',
          'pt-br': 'Contato ou senha incorretos.',
        },
        email: {
          de: 'E-Mail-Adresse oder Passwort ist falsch.',
          en: 'Email or password is incorrect.',
          es: 'El correo electrónico o la contraseña son incorrectos.',
          fr: 'L’adresse e-mail ou le mot de passe est incorrect.',
          it: 'Email o password non corretti.',
          'pt-br': 'E-mail ou senha incorretos.',
        },
        phone: {
          de: 'Telefonnummer oder Passwort ist falsch.',
          en: 'Phone or password is incorrect.',
          es: 'El teléfono o la contraseña son incorrectos.',
          fr: 'Le téléphone ou le mot de passe est incorrect.',
          it: 'Telefono o password non corretti.',
          'pt-br': 'Telefone ou senha incorretos.',
        },
      },
      TYPED_CONTACTS,
    ),
    {
      de: 'Die Anmeldung mit diesem Konto ist nicht möglich.',
      en: 'This account could not be signed in.',
      es: 'No se pudo iniciar sesión con esta cuenta.',
      fr: 'Impossible de se connecter avec ce compte.',
      it: 'Impossibile accedere con questo account.',
      'pt-br': 'Não foi possível entrar com esta conta.',
    },
  ),
  phone_required: wordsWith('phone_required', {
    de: 'Ein neues Konto braucht eine Telefonnummer.',
    en: 'A new account needs a phone.',
    es: 'Una cuenta nueva necesita un teléfono.',
    fr: 'Un nouveau compte a besoin d’un numéro de téléphone.',
    it: 'Un nuovo account ha bisogno di un telefono.',
    'pt-br': 'Uma conta nova precisa de um telefone.',
  }),
  phone_taken: wordsWith('phone', {
    de: 'Diese Telefonnummer gehört zu einem anderen Konto.',
    en: 'This phone number belongs to another account.',
    es: 'Este teléfono pertenece a otra cuenta.',
    fr: 'Ce numéro de téléphone appartient à un autre compte.',
    it: 'Questo numero di telefono appartiene a un altro account.',
    'pt-br': 'Este telefone pertence a outra conta.',
  }),
  phone_unchanged: wordsWith('phone_proof', {
    de: 'Das ist bereits Ihre Telefonnummer.',
    en: 'This is already your phone.',
    es: 'Este ya es tu teléfono.',
    fr: 'C’est déjà votre numéro de téléphone.',
    it: 'Questo è già il tuo telefono.',
    'pt-br': 'Este já é o seu telefone.',
  }),
  provider_email_unverified: wordsWhen(
    (features) =>
      features.has('sign_in_social') && features.has('email_required'),
    {
      de: 'Der Anbieter hat Ihre E-Mail-Adresse nicht bestätigt. Melden Sie sich auf andere Weise an.',
      en: 'The provider did not confirm your email. Sign in another way.',
      es: 'El proveedor no confirmó tu correo. Entra de otra forma.',
      fr: 'Le fournisseur n’a pas confirmé votre e-mail. Connectez-vous autrement.',
      it: 'Il provider non ha confermato la tua email. Accedi in un altro modo.',
      'pt-br': 'O provedor não confirmou seu e-mail. Entre de outra forma.',
    },
  ),
}

/** The notice of a changed phone, sent to the proved address of the account. */
export const PHONE_CHANGED_EMAIL: CopyTree = {
  body: {
    de: 'Ihr Konto verwendet jetzt die Nummer <strong>{phone}</strong>.',
    en: 'Your account now uses the number <strong>{phone}</strong>.',
    es: 'Tu cuenta ahora usa el número <strong>{phone}</strong>.',
    fr: 'Votre compte utilise désormais le numéro <strong>{phone}</strong>.',
    it: 'Il tuo account ora usa il numero <strong>{phone}</strong>.',
    'pt-br': 'Sua conta agora usa o número <strong>{phone}</strong>.',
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
    de: 'Ihr Konto verwendet jetzt eine andere Nummer.',
    en: 'Your account now uses another number.',
    es: 'Tu cuenta ahora usa otro número.',
    fr: 'Votre compte utilise désormais un autre numéro.',
    it: 'Il tuo account ora usa un altro numero.',
    'pt-br': 'Sua conta agora usa outro número.',
  },
  subject: {
    de: 'Ihre Telefonnummer wurde geändert',
    en: 'Your phone changed',
    es: 'Cambió tu teléfono',
    fr: 'Votre numéro de téléphone a changé',
    it: 'Il tuo telefono è cambiato',
    'pt-br': 'Seu telefone mudou',
  },
  title: {
    de: 'Die Telefonnummer Ihres Kontos wurde geändert',
    en: 'The phone of your account changed',
    es: 'Cambió el teléfono de tu cuenta',
    fr: 'Le téléphone de votre compte a changé',
    it: 'Il telefono del tuo account è cambiato',
    'pt-br': 'O telefone da sua conta mudou',
  },
}

/** The search of a list of people: their name, or the contact it shows under it. */
export const PEOPLE_SEARCH_PLACEHOLDER: Copy = wordsWith(
  'email_required',
  {
    de: 'Nach Name oder E-Mail-Adresse suchen',
    en: 'Search by name or email',
    es: 'Buscar por nombre o correo',
    fr: 'Rechercher par nom ou adresse e-mail',
    it: 'Cerca per nome o email',
    'pt-br': 'Pesquise por nome ou e-mail',
  },
  {
    de: 'Nach Name oder Telefonnummer suchen',
    en: 'Search by name or phone',
    es: 'Buscar por nombre o teléfono',
    fr: 'Rechercher par nom ou téléphone',
    it: 'Cerca per nome o telefono',
    'pt-br': 'Pesquise por nome ou telefone',
  },
)
