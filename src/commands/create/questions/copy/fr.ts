import type { CreateCopy } from './types.js'

export const FR_COPY: CreateCopy = {
  accounts: 'Comptes à ouvrir',
  active: 'Créer',
  alwaysOn: 'Toujours activé',
  appAccess: {
    private: 'Privée, demande toujours la connexion',
    public: 'Publique, des écrans s’ouvrent sans connexion',
  },
  appAccessAbout:
    'Dans une app publique, seul ce qui exige une personne demande la connexion.',
  appAccessAsk: "L'app « {app} » est-elle privée ou publique ?",
  appPeople: {
    customer: 'Utilisateur final',
    platform: 'Votre équipe',
    team: "Équipe de l'entreprise",
  },
  appPeopleAsk: "Qui utilise l'app « {app} » ?",
  appPlatform: {
    both: 'SPA et App',
    native: 'App (native)',
    web: 'SPA (web)',
  },
  appPlatformAsk: "L'app « {app} » est-elle une SPA ou une App ?",
  cancelled: 'Création annulée.',
  confirm: 'Créer ce dépôt ?',
  groups: {
    content: 'Contenu et historique',
    conversation: 'Avant tout',
    hosting: 'Hébergement',
    invitation: "Invitation de l'équipe",
    notices: 'Notifications',
    people: 'Qui utilise',
    project: 'Projet',
    sign_in: 'Compte et connexion',
    storage: 'Où stocker',
    tools: 'Outils',
  },
  inactive: 'Annuler',
  intro:
    'Les flèches déplacent, Espace coche dans les listes, Entrée confirme. Entrée seule accepte la réponse recommandée, placée en premier.',
  none: 'aucun',
  notBuilt:
    'Le CLI ne génère pas encore ces réponses. Elles sont enregistrées :',
  problems: {
    app_name:
      "Nom d'app invalide ou déjà utilisé : {values}. Utilisez des lettres minuscules, sans accent ni espace.",
    apps_empty: 'Choisissez ou saisissez au moins une app.',
    color: 'La couleur utilise le format #0B6B57.',
    country: 'Le pays utilise deux lettres majuscules, comme AR.',
    domain: 'Le domaine utilise le format acme.com, sans https.',
    invite_empty: "Choisissez au moins un moyen d'envoyer l'invitation.",
    locales_empty: 'Choisissez au moins une langue.',
    name: 'Le nom du dépôt utilise des lettres minuscules, des chiffres et des tirets, et commence par une lettre.',
    recovery_impossible:
      'Avec un mot de passe, au moins un contact doit être confirmé pour pouvoir le récupérer.',
    sign_in_empty: 'Choisissez au moins une façon de se connecter.',
    sign_in_unreachable:
      'Un code envoyé à un contact que le compte peut ne pas avoir ne laisse entrer personne la première fois : choisissez aussi un mot de passe, un fournisseur social ou le code d’un contact obligatoire.',
    stage_name:
      "Nom d'environnement invalide : {values}. Utilisez exactement trois lettres minuscules, comme tst, hml, sbx.",
  },
  questions: {
    app_details: {
      about:
        "SPA génère l'app web. App est native : elle génère seulement l'audience et le contrat dans l'API. De l'app de l'utilisateur, seulement le dossier.",
      ask: 'Chacune est-elle une SPA ou une App ?',
    },
    apps: {
      about:
        "Une app, une audience dans l'API et les permissions de chacune. L'app de connexion est toujours créée.",
      ask: 'Quelles apps le produit a-t-il ?',
      options: {
        backoffice: {
          hint: 'Votre équipe, qui voit tout.',
          label: 'Backoffice',
        },
        console: {
          hint: "Les personnes qui travaillent dans l'entreprise cliente.",
          label: 'Gestion web',
        },
        customer: {
          hint: "Qui achète ou utilise le service. Seul son dossier est créé pour l'instant.",
          label: "App de l'utilisateur",
        },
      },
    },
    audit: {
      about: "Un domain à part, à côté d'IAM, avec l'écran d'historique.",
      ask: "Conserver l'historique de qui a fait quoi ?",
      options: {
        no: {
          hint: "Ce qui se passe avant l'activation ne se récupère pas.",
          label: 'Non',
        },
        yes: {
          label: 'Oui',
        },
      },
    },
    base_locale: {
      about:
        'La langue de référence ; les autres sont vérifiées par rapport à elle. Difficile à changer ensuite.',
      ask: 'Langue principale',
    },
    cache_store: {
      about:
        "Rien pour l'instant. C'est enregistré pour quand le projet en aura besoin.",
      ask: "Si le projet a besoin d'un cache, utiliser Redis ?",
      options: {
        dynamodb: {
          label: 'Non, DynamoDB',
        },
        redis: {
          hint: 'Créé seulement à la première utilisation.',
          label: 'Oui, Redis',
        },
      },
    },
    channels: {
      about:
        'Le canal, les préférences de la personne et un exemple de notification.',
      ask: 'Par où prévenir la personne ?',
      options: {
        email: {
          label: 'E-mail',
        },
        in_app: {
          label: "Cloche dans l'app",
        },
        push: {
          label: 'Push sur le mobile',
        },
        realtime: {
          hint: "Le serveur prévient une app aussitôt. L'écran web relit toutes les 30 secondes.",
          label: 'Temps réel',
        },
        whatsapp: {
          label: 'WhatsApp (Meta)',
        },
      },
    },
    color: {
      about:
        'Le thème des apps et des e-mails. La couleur du texte par-dessus se déduit toute seule.',
      ask: 'Couleur principale',
      options: {
        '#1D4ED8': {
          label: 'Bleu',
        },
        '#6D28D9': {
          label: 'Violet',
        },
        '#14161B': {
          label: 'Noir',
        },
        '#047857': {
          label: 'Vert',
        },
        '#BE185D': {
          label: 'Rose',
        },
        '#C2410C': {
          label: 'Orange',
        },
      },
      typed: 'Quelle couleur ? Ex. : #0B6B57',
    },
    contact: {
      about:
        "La colonne, l'index unique et le champ dans les écrans. Difficile à changer ensuite.",
      ask: 'Quel contact est obligatoire sur le compte ?',
      options: {
        both: {
          label: 'Les deux',
        },
        email: {
          label: 'E-mail',
        },
        phone: {
          label: 'Mobile',
        },
      },
    },
    content_inputs: {
      about: 'Sans cela, seuls les textes du système sont traduits.',
      ask: 'Le formulaire a donc un champ pour chaque langue ?',
      options: {
        no: {
          hint: 'Ce qui est dans la base reste tel que saisi.',
          label: 'Non, un seul champ',
        },
        yes: {
          hint: 'La base conserve un texte par langue.',
          label: 'Oui, la personne écrit dans chaque langue',
        },
      },
    },
    content_translation: {
      about: "La personne écrit une fois, et l'IA traduit en arrière-plan.",
      ask: 'Traduire par IA ce que les personnes écrivent ?',
      options: {
        no: {
          label: 'Non',
        },
        yes: {
          label: 'Oui',
        },
      },
    },
    conversation_locale: {
      about: 'La langue des questions, des erreurs et du résumé.',
      ask: 'Dans quelle langue voulez-vous continuer ?',
    },
    country: {
      about:
        "Indicatif téléphonique, devise, fuseau horaire et format d'adresse par défaut.",
      ask: 'Pays principal',
      options: {
        BR: {
          label: 'Brésil',
        },
        PT: {
          label: 'Portugal',
        },
        US: {
          label: 'États-Unis',
        },
      },
      typed: 'Quel pays ? Deux lettres, comme AR',
    },
    customer_entry: {
      about:
        "L'inscription de l'utilisateur final et la fiche créée par l'équipe.",
      ask: "Comment l'utilisateur final obtient-il un compte ?",
      options: {
        both: {
          label: 'Les deux',
        },
        self: {
          label: "Il s'inscrit lui-même",
        },
        team: {
          label: "L'équipe l'inscrit et il prend le compte en main",
        },
      },
    },
    domain: {
      about: "Les adresses des apps et l'expéditeur des e-mails.",
      ask: 'Domaine du produit',
      options: {
        '': {
          label: 'Décider plus tard',
        },
      },
      typed: 'Quel domaine ? Ex. : acme.com',
    },
    email_code: {
      about: "Le code, les limites d'essais et le changement d'e-mail.",
      ask: "Confirmer l'e-mail avec un code ?",
      options: {
        before: {
          label: "Oui, à l'inscription",
        },
        later: {
          label: 'Oui, plus tard, dans le profil',
        },
        none: {
          label: 'Pas de confirmation',
        },
      },
    },
    email_provider: {
      about: "L'expéditeur, le domaine et les clés.",
      ask: 'Qui envoie les e-mails ?',
      options: {
        ses: {
          label: 'AWS SES',
        },
        smtp: {
          label: "SMTP d'un autre service",
        },
      },
    },
    hosting: {
      about: "La déclaration de l'infra et les workflows de publication.",
      ask: "Où tournent l'API et la base de données ?",
      options: {
        host: {
          hint: 'Le moins cher.',
          label: 'Un seul serveur',
        },
        managed: {
          hint: 'Plus cher, plus facile à faire grandir.',
          label: 'Services gérés (Fargate et RDS)',
        },
        serverless: {
          hint: 'Pas encore publié dans un projet.',
          label: 'API sur Lambda',
        },
      },
    },
    idempotency_store: {
      about:
        "Toujours activée : une requête répétée ne facture ni ne crée en double. Seul l'endroit change.",
      ask: 'Idempotence : DynamoDB ou Redis ?',
      options: {
        dynamodb: {
          hint: "Payé à l'usage, sans coût à l'arrêt.",
          label: 'DynamoDB',
        },
        redis: {
          hint: 'Un serveur de plus. Les workers restent sur DynamoDB.',
          label: 'Redis',
        },
      },
    },
    install: {
      about: 'Lance pnpm install à la fin.',
      ask: 'Installer les dépendances maintenant ?',
      options: {
        no: {
          label: 'Non',
        },
        yes: {
          label: 'Oui',
        },
      },
    },
    invite_channels: {
      about:
        "L'envoi et le contact demandé à la personne qui invite. Valable 7 jours.",
      ask: "Par où l'invitation arrive-t-elle ?",
      options: {
        email: {
          label: 'E-mail',
        },
        link: {
          hint: "La personne qui invite le copie et l'envoie comme elle veut.",
          label: 'Lien à copier',
        },
        whatsapp: {
          label: 'WhatsApp',
        },
      },
    },
    invite_scope: {
      about: 'La portée du rôle de la personne qui arrive.',
      ask: "L'invitation vaut pour quoi ?",
      options: {
        organization: {
          label: "Toute l'entreprise",
        },
        workspaces: {
          label: 'La personne qui invite choisit le lieu',
        },
      },
    },
    invite_send: {
      about: "La règle d'envoi et ce que l'écran d'invitation demande.",
      ask: 'Avec e-mail et WhatsApp, par lequel envoyer ?',
      options: {
        both: {
          hint: 'À chaque contact renseigné.',
          label: 'Par les deux',
        },
        choose: {
          label: 'La personne qui invite choisit',
        },
      },
    },
    locales: {
      about: 'Textes des écrans, erreurs et messages dans chaque langue.',
      ask: "Langues de l'interface",
    },
    lock_store: {
      about:
        "Rien pour l'instant. Les conflits sur les données de la base utilisent toujours le verrou de Postgres.",
      ask: 'Et pour un verrou externe ou une limite de requêtes, utiliser Redis ?',
      options: {
        dynamodb: {
          label: 'Non, DynamoDB',
        },
        redis: {
          hint: 'Créé seulement à la première utilisation.',
          label: 'Oui, Redis',
        },
      },
    },
    name: {
      about: 'Dossier, paquets et noms sur AWS. Difficile à changer ensuite.',
      ask: 'Nom du dépôt',
    },
    organization_entry: {
      about:
        "L'inscription ouverte ou la création par l'exploitation seulement.",
      ask: 'Comment une entreprise entre-t-elle dans le produit ?',
      options: {
        invite: {
          label: "Seulement sur invitation de l'exploitation",
        },
        self: {
          label: 'Inscription ouverte',
        },
      },
    },
    other_apps: {
      about: "Chacune devient une app et une audience dans l'API.",
      ask: "Y a-t-il d'autres apps ?",
      options: {
        checkout: {
          hint: "SPA, pour l'utilisateur final.",
          label: 'Checkout',
        },
        management: {
          hint: "App, pour l'équipe de l'entreprise.",
          label: 'Gestion sur mobile',
        },
        partner: {
          hint: "SPA, pour l'équipe de l'entreprise.",
          label: 'Partenaires',
        },
      },
      typed: 'Quelles apps ? Noms en anglais, séparés par des virgules',
    },
    other_contact: {
      about: 'Le champ facultatif dans le profil, ou rien.',
      ask: "Et l'autre contact ?",
      options: {
        none: {
          label: "N'est pas utilisé",
        },
        optional: {
          label: 'Facultatif',
        },
      },
    },
    phone_code: {
      about:
        "Le code par WhatsApp. Le numéro n'est enregistré qu'une fois prouvé.",
      ask: 'Confirmer le mobile avec un code ?',
      options: {
        before: {
          label: 'Oui, par WhatsApp',
        },
        none: {
          hint: 'Il devient une simple donnée de contact.',
          label: 'Pas de confirmation',
        },
      },
    },
    product: {
      about: 'Le nom dans les écrans, les e-mails et le blueprint.',
      ask: 'Nom du produit',
    },
    recovery: {
      about: "Le code de récupération et l'écran.",
      ask: 'Récupérer le mot de passe par où ?',
      options: {
        both: {
          label: 'La personne choisit',
        },
        email: {
          label: 'E-mail',
        },
        phone: {
          label: 'WhatsApp',
        },
      },
    },
    region: {
      about: 'Où les données restent. Difficile à changer ensuite.',
      ask: 'Région AWS',
      options: {
        'sa-east-1': {
          hint: 'Le plus proche du Brésil.',
          label: 'São Paulo',
        },
        'us-east-1': {
          label: 'Virginie',
        },
      },
    },
    search_store: {
      about:
        "Rien pour l'instant. C'est enregistré pour quand le projet en aura besoin.",
      ask: "Si le projet a besoin d'une recherche par texte, quoi utiliser ?",
      options: {
        opensearch: {
          hint: 'Gros volume. Un serveur de plus.',
          label: 'OpenSearch',
        },
        postgres: {
          hint: 'Sans serveur supplémentaire.',
          label: 'Postgres',
        },
      },
    },
    sign_in: {
      about:
        'Les écrans, les routes et les sessions de chaque façon de se connecter.',
      ask: 'Comment la personne se connecte-t-elle ?',
      options: {
        apple: {
          label: 'Apple',
        },
        email_code: {
          label: 'Code par e-mail',
        },
        facebook: {
          label: 'Facebook',
        },
        google: {
          label: 'Google',
        },
        microsoft: {
          label: 'Microsoft',
        },
        password: {
          label: 'Mot de passe',
        },
        phone_code: {
          label: 'Code par WhatsApp',
        },
      },
    },
    skills: {
      about: "Les règles de Turystack que l'agent suit.",
      ask: 'Installer les skills pour quel agent ?',
      options: {
        claude: {
          label: 'Claude Code',
        },
        codex: {
          label: 'Codex',
        },
      },
    },
    stages: {
      about:
        "Chaque environnement a sa propre base de données et ses propres adresses, et la version passe de l'un à l'autre jusqu'à la production.",
      ask: 'Quels environnements dans le cloud, en plus de la production ?',
      options: {
        dev: {
          label: 'Développement (dev)',
        },
        stg: {
          label: 'Préproduction (stg)',
        },
      },
      typed:
        'Quels environnements ? Trois lettres chacun, séparés par des virgules, comme tst, hml, sbx',
    },
    tenancy: {
      about:
        'Ce que voit chaque session et à qui les rôles sont liés. Difficile à changer ensuite.',
      ask: 'À qui appartiennent les données ?',
      options: {
        organizations: {
          hint: 'Qui se connecte travaille dans une entreprise.',
          label: "D'une entreprise",
        },
        users: {
          hint: "Sans entreprise ni lieu. Les rôles et permissions sont ceux de l'utilisateur.",
          label: 'De la personne seulement',
        },
        workspaces: {
          hint: 'Ex. : une école avec trois sites.',
          label: "D'une entreprise avec plusieurs lieux",
        },
      },
    },
    translation_provider: {
      about: 'La clé et le modèle utilisés par le worker.',
      ask: 'Quelle IA traduit ?',
      options: {
        anthropic: {
          label: 'Anthropic',
        },
        gemini: {
          label: 'Gemini',
        },
        openai: {
          label: 'OpenAI',
        },
      },
    },
  },
  reasons: {
    account_without_email: "Le compte n'a pas d'e-mail.",
    account_without_phone: "Le compte n'a pas de mobile.",
    needs_backoffice: "Nécessite le backoffice, où l'équipe crée l'entreprise.",
    needs_email_code: "Nécessite l'e-mail confirmé par un code.",
    needs_native_app: 'Nécessite une app native.',
    needs_phone_code: 'Nécessite le mobile confirmé par WhatsApp.',
    no_company:
      "Les données sont celles de la personne : il n'y a pas d'entreprise.",
    sends_email_codes: 'envoie les codes par e-mail',
    sends_invitation: "envoie l'invitation",
    sends_phone_codes: 'envoie les codes du mobile',
  },
  recommended: 'recommandé',
  summary: 'Résumé',
  summaryLabels: {
    apps: 'Apps',
    audit: 'Historique',
    channels: 'Notifications',
    color: 'Couleur',
    contact: 'Compte',
    hosting: 'Hébergement',
    idempotency_store: 'Idempotence',
    invite_channels: 'Invitation',
    locales: 'Langues',
    name: 'Dépôt',
    other_apps: 'Autres apps',
    product: 'Produit',
    region: 'Région',
    sign_in: 'Se connecte avec',
    stages: 'Environnements',
    tenancy: 'Données',
  },
  typeOther: 'Saisir un autre',
  warnings: {
    apple_with_social:
      "Avec une app sur iPhone et une connexion par un tiers, le store demande souvent aussi celle d'Apple.",
    link_forwarded:
      "Un lien copié peut être transféré : à l'acceptation, la personne saisit un code envoyé au contact invité.",
    phone_after_social:
      'La connexion par un tiers ne fournit pas le mobile : la personne complète le profil à la première connexion.',
    redis_cost:
      'Redis naît avec le projet : un serveur de plus, avec un coût fixe chaque mois.',
    serverless_unproven:
      "L'API sur Lambda n'a encore été publiée dans aucun projet.",
    ses_sandbox:
      "AWS doit autoriser l'envoi d'e-mails à n'importe quelle adresse avant la publication.",
    stage_cost: 'Chaque environnement dans le cloud a son propre coût.',
    whatsapp_account:
      'WhatsApp : ouvrez le compte chez Meta et faites approuver les modèles de message avant de publier.',
  },
  warningsTitle: 'Attention',
}
