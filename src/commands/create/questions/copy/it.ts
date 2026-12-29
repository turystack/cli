import type { CreateCopy } from './types.js'

export const IT_COPY: CreateCopy = {
  accounts: 'Account da aprire',
  active: 'Crea',
  alwaysOn: 'Sempre attivo',
  appAccess: {
    private: "Privata, chiede sempre l'accesso",
    public: 'Pubblica, alcune schermate si aprono senza accesso',
  },
  appAccessAbout:
    "In un'app pubblica chiede l'accesso solo ciò che richiede una persona.",
  appAccessAsk: "L'app «{app}» è privata o pubblica?",
  appPeople: {
    customer: 'Utente finale',
    platform: 'Il tuo team',
    team: "Team dell'azienda",
  },
  appPeopleAsk: "Chi usa l'app «{app}»?",
  appPlatform: {
    both: 'SPA e App',
    native: 'App (nativa)',
    web: 'SPA (web)',
  },
  appPlatformAsk: "L'app «{app}» è una SPA o un'App?",
  cancelled: 'Creazione annullata.',
  confirm: 'Creare questo repository?',
  groups: {
    content: 'Contenuti e cronologia',
    conversation: 'Prima di tutto',
    hosting: 'Hosting',
    invitation: 'Invito del team',
    notices: 'Avvisi',
    people: 'Chi lo usa',
    project: 'Progetto',
    sign_in: 'Account e accesso',
    storage: 'Dove salvare',
    tools: 'Strumenti',
  },
  inactive: 'Annulla',
  intro:
    'Le frecce spostano, Spazio seleziona negli elenchi, Invio conferma. Solo Invio accetta la risposta consigliata, che viene per prima.',
  none: 'nessuno',
  notBuilt: 'Il CLI non genera ancora queste risposte. Restano salvate:',
  problems: {
    app_name:
      "Nome dell'app non valido o già usato: {values}. Usa lettere minuscole, senza accenti né spazi.",
    apps_empty: "Scegli o scrivi almeno un'app.",
    color: 'Il colore usa il formato #0B6B57.',
    country: 'Il paese usa due lettere maiuscole, come AR.',
    domain: 'Il dominio usa il formato acme.com, senza https.',
    invite_empty: "Scegli almeno un modo per inviare l'invito.",
    locales_empty: 'Scegli almeno una lingua.',
    name: 'Il nome del repository usa lettere minuscole, numeri e trattini, e inizia con una lettera.',
    recovery_impossible:
      'Con la password, almeno un contatto deve essere confermato per poterla recuperare.',
    sign_in_empty: 'Scegli almeno un modo per accedere.',
    sign_in_unreachable:
      'Un codice a un contatto che l’account può non avere non fa entrare nessuno la prima volta: scegli anche una password, un provider social o il codice di un contatto obbligatorio.',
    stage_name:
      "Nome dell'ambiente non valido: {values}. Usa esattamente tre lettere minuscole, come tst, hml, sbx.",
  },
  questions: {
    app_details: {
      about:
        "SPA genera l'app web. App è nativa: genera solo l'audience e il contratto nell'API. Dell'app dell'utente, solo la cartella.",
      ask: "Ognuna è una SPA o un'App?",
    },
    apps: {
      about:
        "Un'app, un'audience nell'API e i permessi di ciascuna. L'app di accesso viene sempre creata.",
      ask: 'Quali app ha il prodotto?',
      options: {
        backoffice: {
          hint: 'Il tuo team, che vede tutto.',
          label: 'Backoffice',
        },
        console: {
          hint: "Chi lavora nell'azienda cliente.",
          label: 'Gestione web',
        },
        customer: {
          hint: 'Chi compra o usa il servizio. Per ora si crea solo la sua cartella.',
          label: "App dell'utente",
        },
      },
    },
    audit: {
      about:
        'Un domain a parte, accanto a IAM, con la schermata della cronologia.',
      ask: 'Salvare la cronologia di chi ha fatto cosa?',
      options: {
        no: {
          hint: 'Ciò che accade prima di attivarla non si recupera.',
          label: 'No',
        },
        yes: {
          label: 'Sì',
        },
      },
    },
    base_locale: {
      about:
        'La lingua di riferimento; le altre vengono confrontate con essa. Difficile da cambiare dopo.',
      ask: 'Lingua principale',
    },
    cache_store: {
      about:
        'Niente per ora. Resta salvato per quando il progetto ne avrà bisogno.',
      ask: 'Se il progetto ha bisogno di una cache, usare Redis?',
      options: {
        dynamodb: {
          label: 'No, DynamoDB',
        },
        redis: {
          hint: 'Viene creato solo al primo utilizzo.',
          label: 'Sì, Redis',
        },
      },
    },
    channels: {
      about: 'Il canale, le preferenze della persona e un esempio di avviso.',
      ask: 'Come avvisare la persona?',
      options: {
        email: {
          label: 'E-mail',
        },
        in_app: {
          label: "Campanella dentro l'app",
        },
        push: {
          label: 'Push sul cellulare',
        },
        realtime: {
          hint: "Il server avvisa subito un'app. La schermata web rilegge ogni 30 secondi.",
          label: 'Tempo reale',
        },
        whatsapp: {
          label: 'WhatsApp (Meta)',
        },
      },
    },
    color: {
      about:
        'Il tema delle app e delle e-mail. Il colore del testo sopra si sceglie da solo.',
      ask: 'Colore principale',
      options: {
        '#1D4ED8': {
          label: 'Blu',
        },
        '#6D28D9': {
          label: 'Viola',
        },
        '#14161B': {
          label: 'Nero',
        },
        '#047857': {
          label: 'Verde',
        },
        '#BE185D': {
          label: 'Rosa',
        },
        '#C2410C': {
          label: 'Arancione',
        },
      },
      typed: 'Quale colore? Es.: #0B6B57',
    },
    contact: {
      about:
        "La colonna, l'indice univoco e il campo nelle schermate. Difficile da cambiare dopo.",
      ask: "Quale contatto è obbligatorio nell'account?",
      options: {
        both: {
          label: 'Entrambi',
        },
        email: {
          label: 'E-mail',
        },
        phone: {
          label: 'Cellulare',
        },
      },
    },
    content_inputs: {
      about: 'Senza questo, vengono tradotti solo i testi del sistema.',
      ask: 'Quindi il modulo ha un campo per ogni lingua?',
      options: {
        no: {
          hint: 'Ciò che sta nel database resta come è stato scritto.',
          label: 'No, un solo campo',
        },
        yes: {
          hint: 'Il database salva un testo per lingua.',
          label: 'Sì, la persona scrive in ogni lingua',
        },
      },
    },
    content_translation: {
      about: "La persona scrive una volta e l'IA traduce in background.",
      ask: "Tradurre con l'IA ciò che scrivono le persone?",
      options: {
        no: {
          label: 'No',
        },
        yes: {
          label: 'Sì',
        },
      },
    },
    conversation_locale: {
      about: 'La lingua delle domande, degli errori e del riepilogo.',
      ask: 'In quale lingua vuoi continuare?',
    },
    country: {
      about:
        "Prefisso telefonico, valuta, fuso orario e formato dell'indirizzo predefiniti.",
      ask: 'Paese principale',
      options: {
        BR: {
          label: 'Brasile',
        },
        PT: {
          label: 'Portogallo',
        },
        US: {
          label: 'Stati Uniti',
        },
      },
      typed: 'Quale paese? Due lettere, come AR',
    },
    customer_entry: {
      about: "La registrazione dell'utente finale e la scheda creata dal team.",
      ask: "Come ottiene un account l'utente finale?",
      options: {
        both: {
          label: 'Entrambi',
        },
        self: {
          label: 'Si registra da solo',
        },
        team: {
          label: "Il team lo registra e lui assume l'account",
        },
      },
    },
    domain: {
      about: 'Gli indirizzi delle app e il mittente delle e-mail.',
      ask: 'Dominio del prodotto',
      options: {
        '': {
          label: 'Decidere dopo',
        },
      },
      typed: 'Quale dominio? Es.: acme.com',
    },
    email_code: {
      about: "Il codice, i limiti di tentativi e il cambio dell'e-mail.",
      ask: "Confermare l'e-mail con un codice?",
      options: {
        before: {
          label: 'Sì, alla registrazione',
        },
        later: {
          label: 'Sì, dopo, nel profilo',
        },
        none: {
          label: 'Non si conferma',
        },
      },
    },
    email_provider: {
      about: 'Il mittente, il dominio e le chiavi.',
      ask: 'Chi invia le e-mail?',
      options: {
        ses: {
          label: 'AWS SES',
        },
        smtp: {
          label: 'SMTP di un altro servizio',
        },
      },
    },
    hosting: {
      about: "La dichiarazione dell'infra e i workflow di pubblicazione.",
      ask: "Dove girano l'API e il database?",
      options: {
        host: {
          hint: 'Il più economico.',
          label: 'Un solo server',
        },
        managed: {
          hint: 'Più caro, più facile da far crescere.',
          label: 'Servizi gestiti (Fargate e RDS)',
        },
        serverless: {
          hint: 'Non ancora pubblicato in nessun progetto.',
          label: 'API su Lambda',
        },
      },
    },
    idempotency_store: {
      about:
        'Sempre attiva: una richiesta ripetuta non addebita né crea due volte. Cambia solo il posto.',
      ask: 'Idempotenza: DynamoDB o Redis?',
      options: {
        dynamodb: {
          hint: 'Si paga a consumo, senza costi a riposo.',
          label: 'DynamoDB',
        },
        redis: {
          hint: 'Un server in più. I workers restano su DynamoDB.',
          label: 'Redis',
        },
      },
    },
    install: {
      about: 'Esegue pnpm install alla fine.',
      ask: 'Installare le dipendenze adesso?',
      options: {
        no: {
          label: 'No',
        },
        yes: {
          label: 'Sì',
        },
      },
    },
    invite_channels: {
      about: "L'invio e il contatto richiesto a chi invita. Vale 7 giorni.",
      ask: "Come arriva l'invito?",
      options: {
        email: {
          label: 'E-mail',
        },
        link: {
          hint: 'Chi invita lo copia e lo manda come preferisce.',
          label: 'Link da copiare',
        },
        whatsapp: {
          label: 'WhatsApp',
        },
      },
    },
    invite_scope: {
      about: 'La portata del ruolo di chi entra.',
      ask: "Per dove vale l'invito?",
      options: {
        organization: {
          label: "Tutta l'azienda",
        },
        workspaces: {
          label: 'Chi invita sceglie la sede',
        },
      },
    },
    invite_send: {
      about: "La regola di invio e ciò che chiede la schermata dell'invito.",
      ask: 'Con e-mail e WhatsApp, da quale inviare?',
      options: {
        both: {
          hint: 'A ogni contatto indicato.',
          label: 'Da entrambi',
        },
        choose: {
          label: 'Chi invita sceglie',
        },
      },
    },
    locales: {
      about: 'Testi delle schermate, errori e messaggi in ogni lingua.',
      ask: "Lingue dell'interfaccia",
    },
    lock_store: {
      about:
        'Niente per ora. La contesa sui dati del database usa sempre il blocco di Postgres.',
      ask: 'E per un blocco esterno o un limite di richieste, usare Redis?',
      options: {
        dynamodb: {
          label: 'No, DynamoDB',
        },
        redis: {
          hint: 'Viene creato solo al primo utilizzo.',
          label: 'Sì, Redis',
        },
      },
    },
    name: {
      about: 'Cartella, pacchetti e nomi su AWS. Difficile da cambiare dopo.',
      ask: 'Nome del repository',
    },
    organization_entry: {
      about:
        "La registrazione aperta o la creazione solo da parte dell'operatività.",
      ask: "Come entra un'azienda nel prodotto?",
      options: {
        invite: {
          label: "Solo su invito dell'operatività",
        },
        self: {
          label: 'Registrazione aperta',
        },
      },
    },
    other_apps: {
      about: "Ognuna diventa un'app e un'audience nell'API.",
      ask: 'Ci sono altre app?',
      options: {
        checkout: {
          hint: "SPA, per l'utente finale.",
          label: 'Checkout',
        },
        management: {
          hint: "App, per il team dell'azienda.",
          label: 'Gestione su cellulare',
        },
        partner: {
          hint: "SPA, per il team dell'azienda.",
          label: 'Partner',
        },
      },
      typed: 'Quali app? Nomi in inglese, separati da virgole',
    },
    other_contact: {
      about: 'Il campo facoltativo nel profilo, oppure niente.',
      ask: "E l'altro contatto?",
      options: {
        none: {
          label: 'Non si usa',
        },
        optional: {
          label: 'Facoltativo',
        },
      },
    },
    phone_code: {
      about:
        'Il codice via WhatsApp. Il numero viene salvato solo dopo la verifica.',
      ask: 'Confermare il cellulare con un codice?',
      options: {
        before: {
          label: 'Sì, via WhatsApp',
        },
        none: {
          hint: 'Diventa solo un dato di contatto.',
          label: 'Non si conferma',
        },
      },
    },
    product: {
      about: 'Il nome nelle schermate, nelle e-mail e nel blueprint.',
      ask: 'Nome del prodotto',
    },
    recovery: {
      about: 'Il codice di recupero e la schermata.',
      ask: 'Recuperare la password tramite cosa?',
      options: {
        both: {
          label: 'La persona sceglie',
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
      about: 'Dove restano i dati. Difficile da cambiare dopo.',
      ask: 'Regione AWS',
      options: {
        'sa-east-1': {
          hint: 'La più vicina al Brasile.',
          label: 'San Paolo',
        },
        'us-east-1': {
          label: 'Virginia',
        },
      },
    },
    search_store: {
      about:
        'Niente per ora. Resta salvato per quando il progetto ne avrà bisogno.',
      ask: 'Se il progetto ha bisogno di una ricerca testuale, cosa usare?',
      options: {
        opensearch: {
          hint: 'Grande volume. È un server in più.',
          label: 'OpenSearch',
        },
        postgres: {
          hint: 'Senza server aggiuntivo.',
          label: 'Postgres',
        },
      },
    },
    sign_in: {
      about: 'Le schermate, le rotte e le sessioni di ogni modo di accedere.',
      ask: 'Come accede la persona?',
      options: {
        apple: {
          label: 'Apple',
        },
        email_code: {
          label: 'Codice via e-mail',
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
          label: 'Codice via WhatsApp',
        },
      },
    },
    skills: {
      about: "Le regole di Turystack che l'agente segue.",
      ask: 'Installare le skills per quale agente?',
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
        "Ogni ambiente ha il proprio database e i propri indirizzi, e la versione passa dall'uno all'altro fino alla produzione.",
      ask: 'Quali ambienti nel cloud, oltre alla produzione?',
      options: {
        dev: {
          label: 'Sviluppo (dev)',
        },
        stg: {
          label: 'Collaudo (stg)',
        },
      },
      typed:
        'Quali ambienti? Tre lettere ciascuno, separati da virgole, come tst, hml, sbx',
    },
    tenancy: {
      about:
        'Ciò che vede ogni sessione e a chi sono legati i ruoli. Difficile da cambiare dopo.',
      ask: 'Di chi sono i dati?',
      options: {
        organizations: {
          hint: "Chi entra lavora in un'azienda.",
          label: "Di un'azienda",
        },
        users: {
          hint: "Senza azienda né sede. Ruoli e permessi sono dell'utente.",
          label: 'Solo della persona',
        },
        workspaces: {
          hint: 'Es.: una scuola con tre sedi.',
          label: "Di un'azienda con più sedi",
        },
      },
    },
    translation_provider: {
      about: 'La chiave e il modello usati dal worker.',
      ask: 'Quale IA traduce?',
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
    account_without_email: "L'account non ha e-mail.",
    account_without_phone: "L'account non ha il cellulare.",
    needs_backoffice: "Serve il backoffice, dove il team crea l'azienda.",
    needs_email_code: "Serve l'e-mail confermata con un codice.",
    needs_native_app: "Serve un'app nativa.",
    needs_phone_code: 'Serve il cellulare confermato via WhatsApp.',
    no_company: "I dati sono della persona: non c'è nessuna azienda.",
    sends_email_codes: 'invia i codici via e-mail',
    sends_invitation: "invia l'invito",
    sends_phone_codes: 'invia i codici del cellulare',
  },
  recommended: 'consigliato',
  summary: 'Riepilogo',
  summaryLabels: {
    apps: 'App',
    audit: 'Cronologia',
    channels: 'Avvisi',
    color: 'Colore',
    contact: 'Account',
    hosting: 'Hosting',
    idempotency_store: 'Idempotenza',
    invite_channels: 'Invito',
    locales: 'Lingue',
    name: 'Repository',
    other_apps: 'Altre app',
    product: 'Prodotto',
    region: 'Regione',
    sign_in: 'Accede con',
    stages: 'Ambienti',
    tenancy: 'Dati',
  },
  typeOther: "Scrivi un'altra",
  warnings: {
    apple_with_social:
      "Con un'app su iPhone e accesso tramite terze parti, lo store di solito chiede anche quello di Apple.",
    link_forwarded:
      "Un link copiato può essere inoltrato: all'accettazione, la persona scrive un codice inviato al contatto invitato.",
    phone_after_social:
      "L'accesso tramite terze parti non fornisce il cellulare: la persona completa il profilo al primo accesso.",
    redis_cost:
      'Redis nasce con il progetto: un server in più, con un costo fisso ogni mese.',
    serverless_unproven:
      "L'API su Lambda non è ancora stata pubblicata in nessun progetto.",
    ses_sandbox:
      "AWS deve abilitare l'invio di e-mail a qualsiasi indirizzo prima di pubblicare.",
    stage_cost: 'Ogni ambiente nel cloud ha il suo costo.',
    whatsapp_account:
      "WhatsApp: apri l'account su Meta e fai approvare i modelli di messaggio prima di pubblicare.",
  },
  warningsTitle: 'Attenzione',
}
