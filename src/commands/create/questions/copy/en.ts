import type { CreateCopy } from './types.js'

export const EN_COPY: CreateCopy = {
  accounts: 'Accounts to open',
  active: 'Create',
  alwaysOn: 'Always on',
  appAccess: {
    private: 'Private, always asks to sign in',
    public: 'Public, some screens open signed out',
  },
  appAccessAbout: 'In a public app, only what needs a person asks to sign in.',
  appAccessAsk: 'Is the "{app}" app private or public?',
  appPeople: {
    customer: 'End user',
    platform: 'Your team',
    team: 'Company team',
  },
  appPeopleAsk: 'Who uses the "{app}" app?',
  appPlatform: {
    both: 'SPA and App',
    native: 'App (native)',
    web: 'SPA (web)',
  },
  appPlatformAsk: 'Is the "{app}" app an SPA or an App?',
  cancelled: 'Creation cancelled.',
  confirm: 'Create this repository?',
  groups: {
    content: 'Content and history',
    conversation: 'Before anything else',
    hosting: 'Hosting',
    invitation: 'Team invitation',
    notices: 'Notices',
    people: 'Who uses it',
    project: 'Project',
    sign_in: 'Account and sign-in',
    storage: 'Where to store',
    tools: 'Tools',
  },
  inactive: 'Cancel',
  intro:
    'Arrows move, Space marks in lists, Enter confirms. Enter alone takes the recommended answer, which comes first.',
  none: 'none',
  notBuilt: 'The CLI does not generate these answers yet. They are saved:',
  problems: {
    app_name:
      'Invalid or already used app name: {values}. Use lowercase letters, no accents or spaces.',
    apps_empty: 'Choose or type at least one app.',
    color: 'The color uses the format #0B6B57.',
    country: 'The country uses two capital letters, like AR.',
    domain: 'The domain uses the format acme.com, without https.',
    invite_empty: 'Choose at least one way to send the invitation.',
    locales_empty: 'Choose at least one language.',
    name: 'The repository name uses lowercase letters, numbers and hyphens, starting with a letter.',
    recovery_impossible:
      'With a password, at least one contact must be confirmed so it can be recovered.',
    sign_in_empty: 'Choose at least one way to sign in.',
    sign_in_unreachable:
      'A code to a contact the account may not have lets nobody in the first time: also choose a password, a social provider or the code of a required contact.',
    stage_name:
      'Invalid environment name: {values}. Use exactly three lowercase letters, like tst, hml, sbx.',
  },
  questions: {
    app_details: {
      about:
        'SPA generates the web app. App is native: it generates only the audience and the contract in the API. Of the end user app, only the folder.',
      ask: 'Is each one an SPA or an App?',
    },
    apps: {
      about:
        'One app, one API audience and the permissions of each. The sign-in app is always created.',
      ask: 'Which apps does the product have?',
      options: {
        backoffice: {
          hint: 'Your team, seeing everything.',
          label: 'Backoffice',
        },
        console: {
          hint: 'People who work at the client company.',
          label: 'Web management app',
        },
        customer: {
          hint: 'Who buys or uses the service. Only its folder is created for now.',
          label: 'End user app',
        },
      },
    },
    audit: {
      about: 'Its own domain, next to IAM, with the history screen.',
      ask: 'Keep a history of who did what?',
      options: {
        no: {
          hint: 'Whatever happens before turning it on cannot be recovered.',
          label: 'No',
        },
        yes: {
          label: 'Yes',
        },
      },
    },
    base_locale: {
      about:
        'The reference language; the others are checked against it. Hard to change later.',
      ask: 'Main language',
    },
    cache_store: {
      about: 'Nothing now. It is saved for when the project needs it.',
      ask: 'If the project needs a cache, use Redis?',
      options: {
        dynamodb: {
          label: 'No, DynamoDB',
        },
        redis: {
          hint: 'Only created on first use.',
          label: 'Yes, Redis',
        },
      },
    },
    channels: {
      about: 'The channel, the user preferences and a sample notice.',
      ask: 'How should the person be notified?',
      options: {
        email: {
          label: 'Email',
        },
        in_app: {
          label: 'Bell inside the app',
        },
        push: {
          label: 'Phone push',
        },
        realtime: {
          hint: 'The server tells an app right away. The web screen reads again every 30 seconds.',
          label: 'Real time',
        },
        whatsapp: {
          label: 'WhatsApp (Meta)',
        },
      },
    },
    color: {
      about:
        'The theme of the apps and emails. The text color on top is chosen automatically.',
      ask: 'Main color',
      options: {
        '#1D4ED8': {
          label: 'Blue',
        },
        '#6D28D9': {
          label: 'Purple',
        },
        '#14161B': {
          label: 'Black',
        },
        '#047857': {
          label: 'Green',
        },
        '#BE185D': {
          label: 'Pink',
        },
        '#C2410C': {
          label: 'Orange',
        },
      },
      typed: 'Which color? E.g.: #0B6B57',
    },
    contact: {
      about:
        'The column, the unique index and the field on the screens. Hard to change later.',
      ask: 'Which contact is required on the account?',
      options: {
        both: {
          label: 'Both',
        },
        email: {
          label: 'Email',
        },
        phone: {
          label: 'Mobile phone',
        },
      },
    },
    content_inputs: {
      about: 'Without this, only the system texts are translated.',
      ask: 'So does the form have one field per language?',
      options: {
        no: {
          hint: 'What is in the database stays as it was written.',
          label: 'No, a single field',
        },
        yes: {
          hint: 'The database stores one text per language.',
          label: 'Yes, the person writes in each language',
        },
      },
    },
    content_translation: {
      about: 'The person writes once, and AI translates in the background.',
      ask: 'Translate with AI what people write?',
      options: {
        no: {
          label: 'No',
        },
        yes: {
          label: 'Yes',
        },
      },
    },
    conversation_locale: {
      about: 'The language of the questions, errors and summary.',
      ask: 'Which language do you want to continue in?',
    },
    country: {
      about: 'Default phone code, currency, time zone and address format.',
      ask: 'Main country',
      options: {
        BR: {
          label: 'Brazil',
        },
        PT: {
          label: 'Portugal',
        },
        US: {
          label: 'United States',
        },
      },
      typed: 'Which country? Two letters, like AR',
    },
    customer_entry: {
      about: 'The end user sign-up and the profile created by the team.',
      ask: 'How does the end user get an account?',
      options: {
        both: {
          label: 'Both',
        },
        self: {
          label: 'They sign up themselves',
        },
        team: {
          label: 'The team registers them and they take over the account',
        },
      },
    },
    domain: {
      about: 'The app addresses and the email sender.',
      ask: 'Product domain',
      options: {
        '': {
          label: 'Decide later',
        },
      },
      typed: 'Which domain? E.g.: acme.com',
    },
    email_code: {
      about: 'The code, the attempt limits and the email change.',
      ask: 'Confirm the email with a code?',
      options: {
        before: {
          label: 'Yes, at sign-up',
        },
        later: {
          label: 'Yes, later, in the profile',
        },
        none: {
          label: 'No confirmation',
        },
      },
    },
    email_provider: {
      about: 'The sender, the domain and the keys.',
      ask: 'Who sends the emails?',
      options: {
        ses: {
          label: 'AWS SES',
        },
        smtp: {
          label: 'SMTP from another service',
        },
      },
    },
    hosting: {
      about: 'The infra declaration and the publishing workflows.',
      ask: 'Where do the API and the database run?',
      options: {
        host: {
          hint: 'The cheapest.',
          label: 'A single server',
        },
        managed: {
          hint: 'More expensive, easier to grow.',
          label: 'Managed services (Fargate and RDS)',
        },
        serverless: {
          hint: 'Not yet published in any project.',
          label: 'API on Lambda',
        },
      },
    },
    idempotency_store: {
      about:
        'Always on: a repeated request does not charge or create twice. Only the place changes.',
      ask: 'Idempotency: DynamoDB or Redis?',
      options: {
        dynamodb: {
          hint: 'Pay per use, no idle cost.',
          label: 'DynamoDB',
        },
        redis: {
          hint: 'One more server. The workers stay on DynamoDB.',
          label: 'Redis',
        },
      },
    },
    install: {
      about: 'Runs pnpm install at the end.',
      ask: 'Install the dependencies now?',
      options: {
        no: {
          label: 'No',
        },
        yes: {
          label: 'Yes',
        },
      },
    },
    invite_channels: {
      about:
        'The sending and the contact asked from whoever invites. Valid for 7 days.',
      ask: 'How does the invitation arrive?',
      options: {
        email: {
          label: 'Email',
        },
        link: {
          hint: 'Whoever invites copies it and sends it however they like.',
          label: 'Link to copy',
        },
        whatsapp: {
          label: 'WhatsApp',
        },
      },
    },
    invite_scope: {
      about: 'The reach of the role of whoever joins.',
      ask: 'Where is the invitation valid?',
      options: {
        organization: {
          label: 'The whole company',
        },
        workspaces: {
          label: 'Whoever invites chooses the location',
        },
      },
    },
    invite_send: {
      about: 'The sending rule and what the invitation screen asks.',
      ask: 'With email and WhatsApp, which one to send by?',
      options: {
        both: {
          hint: 'Every contact provided.',
          label: 'Both',
        },
        choose: {
          label: 'Whoever invites chooses',
        },
      },
    },
    locales: {
      about: 'Screen texts, errors and messages in each language.',
      ask: 'Interface languages',
    },
    lock_store: {
      about:
        'Nothing now. Contention over database data always uses the Postgres lock.',
      ask: 'And for an external lock or request limit, use Redis?',
      options: {
        dynamodb: {
          label: 'No, DynamoDB',
        },
        redis: {
          hint: 'Only created on first use.',
          label: 'Yes, Redis',
        },
      },
    },
    name: {
      about: 'Folder, packages and names on AWS. Hard to change later.',
      ask: 'Repository name',
    },
    organization_entry: {
      about: 'Open sign-up or creation only by the operations team.',
      ask: 'How does a company join the product?',
      options: {
        invite: {
          label: 'Only by invitation from operations',
        },
        self: {
          label: 'Open sign-up',
        },
      },
    },
    other_apps: {
      about: 'Each one becomes an app and an API audience.',
      ask: 'Any other apps?',
      options: {
        checkout: {
          hint: 'SPA, for the end user.',
          label: 'Checkout',
        },
        management: {
          hint: 'App, for the company team.',
          label: 'Mobile management',
        },
        partner: {
          hint: 'SPA, for the company team.',
          label: 'Partners',
        },
      },
      typed: 'Which apps? Names in English, separated by commas',
    },
    other_contact: {
      about: 'The optional field in the profile, or nothing.',
      ask: 'And the other contact?',
      options: {
        none: {
          label: 'Not used',
        },
        optional: {
          label: 'Optional',
        },
      },
    },
    phone_code: {
      about:
        'The code by WhatsApp. The number is only saved after it is proven.',
      ask: 'Confirm the mobile phone with a code?',
      options: {
        before: {
          label: 'Yes, by WhatsApp',
        },
        none: {
          hint: 'It becomes just contact data.',
          label: 'No confirmation',
        },
      },
    },
    product: {
      about: 'The name on the screens, in the emails and in the blueprint.',
      ask: 'Product name',
    },
    recovery: {
      about: 'The recovery code and the screen.',
      ask: 'Recover the password how?',
      options: {
        both: {
          label: 'The person chooses',
        },
        email: {
          label: 'Email',
        },
        phone: {
          label: 'WhatsApp',
        },
      },
    },
    region: {
      about: 'Where the data stays. Hard to change later.',
      ask: 'AWS region',
      options: {
        'sa-east-1': {
          hint: 'Closest to Brazil.',
          label: 'São Paulo',
        },
        'us-east-1': {
          label: 'Virginia',
        },
      },
    },
    search_store: {
      about: 'Nothing now. It is saved for when the project needs it.',
      ask: 'If the project needs text search, what to use?',
      options: {
        opensearch: {
          hint: 'Large volume. It is one more server.',
          label: 'OpenSearch',
        },
        postgres: {
          hint: 'No extra server.',
          label: 'Postgres',
        },
      },
    },
    sign_in: {
      about: 'The screens, routes and sessions for each way to sign in.',
      ask: 'How does the person sign in?',
      options: {
        apple: {
          label: 'Apple',
        },
        email_code: {
          label: 'Code by email',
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
          label: 'Password',
        },
        phone_code: {
          label: 'Code by WhatsApp',
        },
      },
    },
    skills: {
      about: 'The Turystack rules the agent follows.',
      ask: 'Install the skills for which agent?',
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
        'Each environment has its own database and addresses, and the version moves from one to the next until production.',
      ask: 'Which cloud environments, besides production?',
      options: {
        dev: {
          label: 'Development (dev)',
        },
        stg: {
          label: 'Staging (stg)',
        },
      },
      typed:
        'Which environments? Three letters each, separated by commas, like tst, hml, sbx',
    },
    tenancy: {
      about:
        'What each session sees and who the roles belong to. Hard to change later.',
      ask: 'Whose data is it?',
      options: {
        organizations: {
          hint: 'Whoever signs in works at a company.',
          label: 'Of one company',
        },
        users: {
          hint: 'No company or location. Roles and permissions belong to the user.',
          label: 'Of the person only',
        },
        workspaces: {
          hint: 'E.g.: a school with three campuses.',
          label: 'A company with several locations',
        },
      },
    },
    translation_provider: {
      about: 'The key and the model used by the worker.',
      ask: 'Which AI translates?',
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
    account_without_email: 'The account has no email.',
    account_without_phone: 'The account has no mobile phone.',
    needs_backoffice:
      'Needs the backoffice, where the operators create the company.',
    needs_email_code: 'Needs the email confirmed by a code.',
    needs_native_app: 'Needs a native app.',
    needs_phone_code: 'Needs the mobile phone confirmed by WhatsApp.',
    no_company: 'The data belongs to the person: there is no company.',
    sends_email_codes: 'sends the codes by email',
    sends_invitation: 'sends the invitation',
    sends_phone_codes: 'sends the mobile phone codes',
  },
  recommended: 'recommended',
  summary: 'Summary',
  summaryLabels: {
    apps: 'Apps',
    audit: 'History',
    channels: 'Notices',
    color: 'Color',
    contact: 'Account',
    hosting: 'Hosting',
    idempotency_store: 'Idempotency',
    invite_channels: 'Invitation',
    locales: 'Languages',
    name: 'Repository',
    other_apps: 'Other apps',
    product: 'Product',
    region: 'Region',
    sign_in: 'Signs in with',
    stages: 'Environments',
    tenancy: 'Data',
  },
  typeOther: 'Type another',
  warnings: {
    apple_with_social:
      'With an iPhone app and third-party sign-in, the store usually asks for Apple sign-in too.',
    link_forwarded:
      'A copied link can be forwarded: on accepting, the person types a code sent to the invited contact.',
    phone_after_social:
      'Third-party sign-in does not provide the mobile phone: the person completes the profile on first access.',
    redis_cost:
      'Redis is created with the project: one more server, with a fixed monthly cost.',
    serverless_unproven:
      'API on Lambda has not been published in any project yet.',
    ses_sandbox:
      'AWS must allow sending email to any address before you publish.',
    stage_cost: 'Each cloud environment has its own cost.',
    whatsapp_account:
      'WhatsApp: open the account at Meta and approve the message templates before publishing.',
  },
  warningsTitle: 'Attention',
}
