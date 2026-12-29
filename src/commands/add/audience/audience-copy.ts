import type { SupportedLocale } from '../../../workspace/locales.js'

export type AudienceCopy = {
  cancelled: string
  confirm: string
  nameAsk: string
  nameInvalid: string
  nameTaken: string
  nativePending: string
  peopleInvalid: string
}

const COPY: Record<SupportedLocale, AudienceCopy> = {
  de: {
    cancelled: 'Abgebrochen. Nichts wurde erstellt.',
    confirm: 'Diese App erstellen?',
    nameAsk: 'Wie heißt die App?',
    nameInvalid:
      'Der Name besteht aus Kleinbuchstaben, Zahlen und Bindestrichen und beginnt mit einem Buchstaben.',
    nameTaken: 'Diesen Namen hat das Repository bereits vergeben.',
    nativePending:
      'Das native Projekt (iOS und Android) wird noch nicht erzeugt. Es gibt bisher die API, den Vertrag und den OAuth-Client.',
    peopleInvalid: 'In diesem Repository nutzen die App: {values}.',
  },
  en: {
    cancelled: 'Cancelled. Nothing was created.',
    confirm: 'Create this app?',
    nameAsk: 'What is the app called?',
    nameInvalid:
      'The name uses lowercase letters, numbers and hyphens, starting with a letter.',
    nameTaken: 'This repository already uses that name.',
    nativePending:
      'The native project (iOS and Android) is not generated yet. What exists so far is the API, the contract and the OAuth client.',
    peopleInvalid: 'In this repository an app is used by: {values}.',
  },
  es: {
    cancelled: 'Cancelado. No se creó nada.',
    confirm: '¿Crear esta app?',
    nameAsk: '¿Cómo se llama la app?',
    nameInvalid:
      'El nombre usa letras minúsculas, números y guiones, y empieza por una letra.',
    nameTaken: 'El repositorio ya usa ese nombre.',
    nativePending:
      'El proyecto nativo (iOS y Android) todavía no se genera. Por ahora existen la API, el contrato y el cliente OAuth.',
    peopleInvalid: 'En este repositorio una app la usan: {values}.',
  },
  fr: {
    cancelled: 'Annulé. Rien n’a été créé.',
    confirm: 'Créer cette application ?',
    nameAsk: 'Comment s’appelle l’application ?',
    nameInvalid:
      'Le nom utilise des minuscules, des chiffres et des tirets, et commence par une lettre.',
    nameTaken: 'Le dépôt utilise déjà ce nom.',
    nativePending:
      'Le projet natif (iOS et Android) n’est pas encore généré. Pour l’instant, il y a l’API, le contrat et le client OAuth.',
    peopleInvalid:
      'Dans ce dépôt, une application est utilisée par : {values}.',
  },
  it: {
    cancelled: 'Annullato. Non è stato creato nulla.',
    confirm: 'Creare questa app?',
    nameAsk: 'Come si chiama l’app?',
    nameInvalid:
      'Il nome usa lettere minuscole, numeri e trattini, e inizia con una lettera.',
    nameTaken: 'Il repository usa già questo nome.',
    nativePending:
      'Il progetto nativo (iOS e Android) non viene ancora generato. Per ora ci sono l’API, il contratto e il client OAuth.',
    peopleInvalid: 'In questo repository un’app è usata da: {values}.',
  },
  'pt-br': {
    cancelled: 'Cancelado. Nada foi criado.',
    confirm: 'Criar este app?',
    nameAsk: 'Qual é o nome do app?',
    nameInvalid:
      'O nome usa letras minúsculas, números e hífen, começando por letra.',
    nameTaken: 'O repositório já usa esse nome.',
    nativePending:
      'O projeto nativo (iOS e Android) ainda não é gerado. Por enquanto existem a API, o contrato e o cliente OAuth.',
    peopleInvalid: 'Neste repositório, quem usa um app é: {values}.',
  },
}

export function audienceCopyOf(locale: SupportedLocale): AudienceCopy {
  return COPY[locale]
}
