import type { CreateCopy } from './types.js'

export const DE_COPY: CreateCopy = {
  accounts: 'Zu eröffnende Konten',
  active: 'Erstellen',
  alwaysOn: 'Immer aktiv',
  appAccess: {
    private: 'Privat, verlangt immer eine Anmeldung',
    public: 'Öffentlich, einige Seiten sind ohne Anmeldung offen',
  },
  appAccessAbout:
    'In einer öffentlichen App verlangt nur das eine Anmeldung, was eine Person braucht.',
  appAccessAsk: 'Ist die App „{app}“ privat oder öffentlich?',
  appPeople: {
    customer: 'Endnutzer',
    platform: 'Ihr Team',
    team: 'Team des Unternehmens',
  },
  appPeopleAsk: 'Wer nutzt die App „{app}“?',
  appPlatform: {
    both: 'SPA und App',
    native: 'App (nativ)',
    web: 'SPA (Web)',
  },
  appPlatformAsk: 'Ist die App „{app}“ eine SPA oder eine App?',
  cancelled: 'Erstellung abgebrochen.',
  confirm: 'Dieses Repository erstellen?',
  groups: {
    content: 'Inhalte und Verlauf',
    conversation: 'Vorab',
    hosting: 'Hosting',
    invitation: 'Einladung des Teams',
    notices: 'Benachrichtigungen',
    people: 'Wer nutzt es',
    project: 'Projekt',
    sign_in: 'Konto und Anmeldung',
    storage: 'Wo speichern',
    tools: 'Werkzeuge',
  },
  inactive: 'Abbrechen',
  intro:
    'Pfeile bewegen, Leertaste markiert in Listen, Enter bestätigt. Nur Enter übernimmt die empfohlene Antwort, die zuerst steht.',
  none: 'keine',
  notBuilt:
    'Das CLI erzeugt diese Antworten noch nicht. Sie werden gespeichert:',
  problems: {
    app_name:
      'Ungültiger oder bereits verwendeter App-Name: {values}. Verwenden Sie Kleinbuchstaben, ohne Akzente und Leerzeichen.',
    apps_empty: 'Wählen oder tippen Sie mindestens eine App.',
    color: 'Die Farbe hat das Format #0B6B57.',
    country: 'Das Land besteht aus zwei Großbuchstaben, zum Beispiel AR.',
    domain: 'Die Domain hat das Format acme.com, ohne https.',
    invite_empty: 'Wählen Sie mindestens einen Weg für die Einladung.',
    locales_empty: 'Wählen Sie mindestens eine Sprache.',
    name: 'Der Repository-Name besteht aus Kleinbuchstaben, Zahlen und Bindestrichen und beginnt mit einem Buchstaben.',
    recovery_impossible:
      'Bei einem Passwort muss mindestens ein Kontakt bestätigt sein, damit es wiederhergestellt werden kann.',
    sign_in_empty: 'Wählen Sie mindestens eine Anmeldeart.',
    sign_in_unreachable:
      'Ein Code an einen Kontakt, den das Konto vielleicht nicht hat, lässt beim ersten Mal niemanden hinein: Wählen Sie auch ein Passwort, einen Social-Anbieter oder den Code eines Pflichtkontakts.',
    stage_name:
      'Ungültiger Umgebungsname: {values}. Verwenden Sie genau drei Kleinbuchstaben, wie tst, hml, sbx.',
  },
  questions: {
    app_details: {
      about:
        'SPA erzeugt die Web-App. App ist nativ: Sie erzeugt nur die Zielgruppe und den Vertrag in der API. Von der App für Endnutzer nur den Ordner.',
      ask: 'Ist jede davon eine SPA oder eine App?',
    },
    apps: {
      about:
        'Eine App, eine Zielgruppe in der API und die Berechtigungen für jede. Die Anmelde-App wird immer erstellt.',
      ask: 'Welche Apps hat das Produkt?',
      options: {
        backoffice: {
          hint: 'Ihr Team, mit Überblick über alles.',
          label: 'Backoffice',
        },
        console: {
          hint: 'Wer im Kundenunternehmen arbeitet.',
          label: 'Web-Verwaltung',
        },
        customer: {
          hint: 'Wer den Dienst kauft oder nutzt. Vorerst wird nur der Ordner angelegt.',
          label: 'App für Endnutzer',
        },
      },
    },
    audit: {
      about: 'Eine eigene Domain neben IAM, mit der Verlaufsansicht.',
      ask: 'Verlauf speichern, wer was getan hat?',
      options: {
        no: {
          hint: 'Was vor dem Einschalten passiert, lässt sich nicht wiederherstellen.',
          label: 'Nein',
        },
        yes: {
          label: 'Ja',
        },
      },
    },
    base_locale: {
      about:
        'Die Referenzsprache; die anderen werden damit abgeglichen. Später schwer zu ändern.',
      ask: 'Hauptsprache',
    },
    cache_store: {
      about: 'Vorerst nichts. Wird gespeichert, falls das Projekt es braucht.',
      ask: 'Falls das Projekt einen Cache braucht, Redis verwenden?',
      options: {
        dynamodb: {
          label: 'Nein, DynamoDB',
        },
        redis: {
          hint: 'Wird erst bei der ersten Nutzung erstellt.',
          label: 'Ja, Redis',
        },
      },
    },
    channels: {
      about:
        'Der Kanal, die Einstellungen der Person und eine Beispielnachricht.',
      ask: 'Wie soll die Person benachrichtigt werden?',
      options: {
        email: {
          label: 'E-Mail',
        },
        in_app: {
          label: 'Glocke in der App',
        },
        push: {
          label: 'Push auf dem Handy',
        },
        realtime: {
          hint: 'Der Server benachrichtigt eine App sofort. Die Webansicht liest alle 30 Sekunden neu.',
          label: 'Echtzeit',
        },
        whatsapp: {
          label: 'WhatsApp (Meta)',
        },
      },
    },
    color: {
      about:
        'Das Design der Apps und der E-Mails. Die Textfarbe darauf ergibt sich von selbst.',
      ask: 'Hauptfarbe',
      options: {
        '#1D4ED8': {
          label: 'Blau',
        },
        '#6D28D9': {
          label: 'Violett',
        },
        '#14161B': {
          label: 'Schwarz',
        },
        '#047857': {
          label: 'Grün',
        },
        '#BE185D': {
          label: 'Rosa',
        },
        '#C2410C': {
          label: 'Orange',
        },
      },
      typed: 'Welche Farbe? Z. B.: #0B6B57',
    },
    contact: {
      about:
        'Die Spalte, der eindeutige Index und das Feld in den Ansichten. Später schwer zu ändern.',
      ask: 'Welcher Kontakt ist im Konto Pflicht?',
      options: {
        both: {
          label: 'Beide',
        },
        email: {
          label: 'E-Mail',
        },
        phone: {
          label: 'Handynummer',
        },
      },
    },
    content_inputs: {
      about: 'Ohne dies werden nur die Systemtexte übersetzt.',
      ask: 'Hat das Formular dann ein Feld für jede Sprache?',
      options: {
        no: {
          hint: 'Was in der Datenbank steht, bleibt wie geschrieben.',
          label: 'Nein, nur ein Feld',
        },
        yes: {
          hint: 'Die Datenbank speichert einen Text pro Sprache.',
          label: 'Ja, die Person schreibt in jeder Sprache',
        },
      },
    },
    content_translation: {
      about: 'Die Person schreibt einmal, und die KI übersetzt im Hintergrund.',
      ask: 'Das, was Personen schreiben, per KI übersetzen?',
      options: {
        no: {
          label: 'Nein',
        },
        yes: {
          label: 'Ja',
        },
      },
    },
    conversation_locale: {
      about: 'Die Sprache der Fragen, der Fehler und der Zusammenfassung.',
      ask: 'In welcher Sprache möchten Sie fortfahren?',
    },
    country: {
      about: 'Standard für Vorwahl, Währung, Zeitzone und Adressformat.',
      ask: 'Hauptland',
      options: {
        BR: {
          label: 'Brasilien',
        },
        PT: {
          label: 'Portugal',
        },
        US: {
          label: 'Vereinigte Staaten',
        },
      },
      typed: 'Welches Land? Zwei Buchstaben, wie AR',
    },
    customer_entry: {
      about:
        'Die Registrierung des Endnutzers und das vom Team angelegte Profil.',
      ask: 'Wie erhält der Endnutzer ein Konto?',
      options: {
        both: {
          label: 'Beides',
        },
        self: {
          label: 'Er registriert sich selbst',
        },
        team: {
          label: 'Das Team legt es an und er übernimmt das Konto',
        },
      },
    },
    domain: {
      about: 'Die Adressen der Apps und der Absender der E-Mails.',
      ask: 'Domain des Produkts',
      options: {
        '': {
          label: 'Später entscheiden',
        },
      },
      typed: 'Welche Domain? Z. B.: acme.com',
    },
    email_code: {
      about: 'Der Code, die Versuchslimits und der Wechsel der E-Mail.',
      ask: 'Die E-Mail mit einem Code bestätigen?',
      options: {
        before: {
          label: 'Ja, bei der Registrierung',
        },
        later: {
          label: 'Ja, später, im Profil',
        },
        none: {
          label: 'Keine Bestätigung',
        },
      },
    },
    email_provider: {
      about: 'Der Absender, die Domain und die Schlüssel.',
      ask: 'Wer versendet die E-Mails?',
      options: {
        ses: {
          label: 'AWS SES',
        },
        smtp: {
          label: 'SMTP eines anderen Dienstes',
        },
      },
    },
    hosting: {
      about:
        'Die Infrastruktur-Deklaration und die Veröffentlichungs-Workflows.',
      ask: 'Wo laufen die API und die Datenbank?',
      options: {
        host: {
          hint: 'Die günstigste Variante.',
          label: 'Ein einzelner Server',
        },
        managed: {
          hint: 'Teurer, leichter zu skalieren.',
          label: 'Verwaltete Dienste (Fargate und RDS)',
        },
        serverless: {
          hint: 'Noch in keinem Projekt veröffentlicht.',
          label: 'API auf Lambda',
        },
      },
    },
    idempotency_store: {
      about:
        'Immer aktiv: Eine wiederholte Anfrage belastet oder erstellt nichts doppelt. Nur der Speicherort ändert sich.',
      ask: 'Idempotenz: DynamoDB oder Redis?',
      options: {
        dynamodb: {
          hint: 'Bezahlung nach Nutzung, keine Kosten im Leerlauf.',
          label: 'DynamoDB',
        },
        redis: {
          hint: 'Ein Server mehr. Die Workers bleiben auf DynamoDB.',
          label: 'Redis',
        },
      },
    },
    install: {
      about: 'Führt am Ende pnpm install aus.',
      ask: 'Die Abhängigkeiten jetzt installieren?',
      options: {
        no: {
          label: 'Nein',
        },
        yes: {
          label: 'Ja',
        },
      },
    },
    invite_channels: {
      about:
        'Der Versand und der Kontakt, der bei der einladenden Person abgefragt wird. Gilt 7 Tage.',
      ask: 'Wie kommt die Einladung an?',
      options: {
        email: {
          label: 'E-Mail',
        },
        link: {
          hint: 'Wer einlädt, kopiert ihn und sendet ihn, wie er möchte.',
          label: 'Link zum Kopieren',
        },
        whatsapp: {
          label: 'WhatsApp',
        },
      },
    },
    invite_scope: {
      about: 'Der Geltungsbereich der Rolle der beitretenden Person.',
      ask: 'Wofür gilt die Einladung?',
      options: {
        organization: {
          label: 'Das gesamte Unternehmen',
        },
        workspaces: {
          label: 'Wer einlädt, wählt den Standort',
        },
      },
    },
    invite_send: {
      about: 'Die Versandregel und was die Einladungsansicht abfragt.',
      ask: 'Bei E-Mail und WhatsApp: worüber senden?',
      options: {
        both: {
          hint: 'An jeden angegebenen Kontakt.',
          label: 'Über beide',
        },
        choose: {
          label: 'Wer einlädt, wählt',
        },
      },
    },
    locales: {
      about: 'Texte der Ansichten, Fehler und Nachrichten in jeder Sprache.',
      ask: 'Sprachen der Oberfläche',
    },
    lock_store: {
      about:
        'Vorerst nichts. Konflikte bei Datenbankdaten nutzen immer die Postgres-Sperre.',
      ask: 'Und für eine externe Sperre oder ein Anfragelimit, Redis verwenden?',
      options: {
        dynamodb: {
          label: 'Nein, DynamoDB',
        },
        redis: {
          hint: 'Wird erst bei der ersten Nutzung erstellt.',
          label: 'Ja, Redis',
        },
      },
    },
    name: {
      about: 'Ordner, Pakete und Namen in AWS. Später schwer zu ändern.',
      ask: 'Name des Repositorys',
    },
    organization_entry: {
      about: 'Offene Registrierung oder Anlage nur durch den Betrieb.',
      ask: 'Wie kommt ein Unternehmen ins Produkt?',
      options: {
        invite: {
          label: 'Nur per Einladung durch den Betrieb',
        },
        self: {
          label: 'Offene Registrierung',
        },
      },
    },
    other_apps: {
      about: 'Jede wird zu einer App und einer Zielgruppe in der API.',
      ask: 'Gibt es weitere Apps?',
      options: {
        checkout: {
          hint: 'SPA, für den Endnutzer.',
          label: 'Checkout',
        },
        management: {
          hint: 'App, für das Team des Unternehmens.',
          label: 'Verwaltung auf dem Handy',
        },
        partner: {
          hint: 'SPA, für das Team des Unternehmens.',
          label: 'Partner',
        },
      },
      typed: 'Welche Apps? Namen auf Englisch, durch Komma getrennt',
    },
    other_contact: {
      about: 'Das optionale Feld im Profil, oder nichts.',
      ask: 'Und der andere Kontakt?',
      options: {
        none: {
          label: 'Wird nicht verwendet',
        },
        optional: {
          label: 'Optional',
        },
      },
    },
    phone_code: {
      about:
        'Der Code per WhatsApp. Die Nummer wird erst nach dem Nachweis gespeichert.',
      ask: 'Die Handynummer mit einem Code bestätigen?',
      options: {
        before: {
          label: 'Ja, per WhatsApp',
        },
        none: {
          hint: 'Sie wird nur noch zu einer Kontaktangabe.',
          label: 'Keine Bestätigung',
        },
      },
    },
    product: {
      about: 'Der Name in den Ansichten, in den E-Mails und im blueprint.',
      ask: 'Name des Produkts',
    },
    recovery: {
      about: 'Der Wiederherstellungscode und die Ansicht.',
      ask: 'Das Passwort worüber wiederherstellen?',
      options: {
        both: {
          label: 'Die Person wählt',
        },
        email: {
          label: 'E-Mail',
        },
        phone: {
          label: 'WhatsApp',
        },
      },
    },
    region: {
      about: 'Wo die Daten liegen. Später schwer zu ändern.',
      ask: 'AWS-Region',
      options: {
        'sa-east-1': {
          hint: 'Am nächsten an Brasilien.',
          label: 'São Paulo',
        },
        'us-east-1': {
          label: 'Virginia',
        },
      },
    },
    search_store: {
      about: 'Vorerst nichts. Wird gespeichert, falls das Projekt es braucht.',
      ask: 'Falls das Projekt eine Textsuche braucht, was verwenden?',
      options: {
        opensearch: {
          hint: 'Großes Volumen. Ein Server mehr.',
          label: 'OpenSearch',
        },
        postgres: {
          hint: 'Kein zusätzlicher Server.',
          label: 'Postgres',
        },
      },
    },
    sign_in: {
      about: 'Die Ansichten, die Routen und die Sitzungen jeder Anmeldeart.',
      ask: 'Wie meldet sich die Person an?',
      options: {
        apple: {
          label: 'Apple',
        },
        email_code: {
          label: 'Code per E-Mail',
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
          label: 'Passwort',
        },
        phone_code: {
          label: 'Code per WhatsApp',
        },
      },
    },
    skills: {
      about: 'Die Turystack-Regeln, denen der Agent folgt.',
      ask: 'Die Skills für welchen Agenten installieren?',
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
        'Jede Umgebung hat eine eigene Datenbank und eigene Adressen, und die Version wandert von einer zur nächsten bis zur Produktion.',
      ask: 'Welche Cloud-Umgebungen, außer der Produktion?',
      options: {
        dev: {
          label: 'Entwicklung (dev)',
        },
        stg: {
          label: 'Abnahme (stg)',
        },
      },
      typed:
        'Welche Umgebungen? Durch Komma getrennt, je drei Buchstaben, wie tst, hml, sbx',
    },
    tenancy: {
      about:
        'Was jede Sitzung sieht und wem die Rollen zugeordnet sind. Später schwer zu ändern.',
      ask: 'Wem gehören die Daten?',
      options: {
        organizations: {
          hint: 'Wer sich anmeldet, arbeitet in einem Unternehmen.',
          label: 'Einem Unternehmen',
        },
        users: {
          hint: 'Ohne Unternehmen und Standort. Rollen und Berechtigungen gehören dem Nutzer.',
          label: 'Nur der Person selbst',
        },
        workspaces: {
          hint: 'Z. B.: eine Schule mit drei Standorten.',
          label: 'Einem Unternehmen mit mehreren Standorten',
        },
      },
    },
    translation_provider: {
      about: 'Der Schlüssel und das Modell, die der Worker verwendet.',
      ask: 'Welche KI übersetzt?',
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
    account_without_email: 'Das Konto hat keine E-Mail.',
    account_without_phone: 'Das Konto hat keine Handynummer.',
    needs_backoffice:
      'Braucht das Backoffice, in dem das Team das Unternehmen anlegt.',
    needs_email_code: 'Braucht die per Code bestätigte E-Mail-Adresse.',
    needs_native_app: 'Braucht eine native App.',
    needs_phone_code: 'Braucht die per WhatsApp bestätigte Handynummer.',
    no_company: 'Die Daten gehören der Person: Es gibt kein Unternehmen.',
    sends_email_codes: 'sendet die Codes per E-Mail',
    sends_invitation: 'sendet die Einladung',
    sends_phone_codes: 'sendet die Handy-Codes',
  },
  recommended: 'empfohlen',
  summary: 'Zusammenfassung',
  summaryLabels: {
    apps: 'Apps',
    audit: 'Verlauf',
    channels: 'Benachrichtigungen',
    color: 'Farbe',
    contact: 'Konto',
    hosting: 'Hosting',
    idempotency_store: 'Idempotenz',
    invite_channels: 'Einladung',
    locales: 'Sprachen',
    name: 'Repository',
    other_apps: 'Weitere Apps',
    product: 'Produkt',
    region: 'Region',
    sign_in: 'Anmeldung mit',
    stages: 'Umgebungen',
    tenancy: 'Daten',
  },
  typeOther: 'Anderes eingeben',
  warnings: {
    apple_with_social:
      'Bei einer iPhone-App mit Anmeldung über Drittanbieter verlangt der Store meist auch die Anmeldung mit Apple.',
    link_forwarded:
      'Ein kopierter Link kann weitergegeben werden: Beim Annehmen gibt die Person einen Code ein, der an den eingeladenen Kontakt gesendet wurde.',
    phone_after_social:
      'Die Anmeldung über Drittanbieter liefert keine Handynummer: Die Person vervollständigt das Profil beim ersten Zugriff.',
    redis_cost:
      'Redis wird mit dem Projekt erstellt: ein Server mehr, mit festen monatlichen Kosten.',
    serverless_unproven:
      'Eine API auf Lambda wurde noch in keinem Projekt veröffentlicht.',
    ses_sandbox:
      'AWS muss den E-Mail-Versand an beliebige Adressen freigeben, bevor Sie veröffentlichen.',
    stage_cost: 'Jede Cloud-Umgebung verursacht eigene Kosten.',
    whatsapp_account:
      'WhatsApp: Eröffnen Sie das Konto bei Meta und lassen Sie die Nachrichtenvorlagen genehmigen, bevor Sie veröffentlichen.',
  },
  warningsTitle: 'Achtung',
}
