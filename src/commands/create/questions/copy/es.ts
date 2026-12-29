import type { CreateCopy } from './types.js'

export const ES_COPY: CreateCopy = {
  accounts: 'Cuentas para abrir',
  active: 'Crear',
  alwaysOn: 'Siempre activo',
  appAccess: {
    private: 'Privada, siempre pide iniciar sesión',
    public: 'Pública, hay pantallas abiertas sin sesión',
  },
  appAccessAbout:
    'En la pública, solo lo que necesita una persona pide iniciar sesión.',
  appAccessAsk: '¿La app "{app}" es privada o pública?',
  appPeople: {
    customer: 'Usuario final',
    platform: 'Tu equipo',
    team: 'Equipo de la empresa',
  },
  appPeopleAsk: '¿Quién usa la app "{app}"?',
  appPlatform: {
    both: 'SPA y App',
    native: 'App (nativa)',
    web: 'SPA (web)',
  },
  appPlatformAsk: '¿La app "{app}" es SPA o App?',
  cancelled: 'Creación cancelada.',
  confirm: '¿Crear este repositorio?',
  groups: {
    content: 'Contenido e historial',
    conversation: 'Antes de nada',
    hosting: 'Alojamiento',
    invitation: 'Invitación del equipo',
    notices: 'Avisos',
    people: 'Quién usa',
    project: 'Proyecto',
    sign_in: 'Cuenta e inicio de sesión',
    storage: 'Dónde guardar',
    tools: 'Herramientas',
  },
  inactive: 'Cancelar',
  intro:
    'Las flechas mueven, Espacio marca en las listas, Enter confirma. Solo Enter acepta lo recomendado, que va primero.',
  none: 'ninguno',
  notBuilt: 'El CLI aún no genera estas respuestas. Quedan guardadas:',
  problems: {
    app_name:
      'Nombre de app no válido o ya usado: {values}. Usa letras minúsculas, sin tildes ni espacios.',
    apps_empty: 'Elige o escribe al menos una app.',
    color: 'El color usa el formato #0B6B57.',
    country: 'El país usa dos letras mayúsculas, como AR.',
    domain: 'El dominio usa el formato acme.com, sin https.',
    invite_empty: 'Elige al menos una vía para la invitación.',
    locales_empty: 'Elige al menos un idioma.',
    name: 'El nombre del repositorio usa letras minúsculas, números y guion, y empieza por una letra.',
    recovery_impossible:
      'Con contraseña, hay que confirmar al menos un contacto para poder recuperarla.',
    sign_in_empty: 'Elige al menos una forma de iniciar sesión.',
    sign_in_unreachable:
      'Un código a un contacto que la cuenta puede no tener no deja entrar a nadie la primera vez: elige también contraseña, un proveedor social o el código de un contacto obligatorio.',
    stage_name:
      'Nombre de entorno no válido: {values}. Usa exactamente tres letras minúsculas, como tst, hml, sbx.',
  },
  questions: {
    app_details: {
      about:
        'SPA genera la app web. App es nativa: genera solo la audiencia y el contrato en la API. De la app del usuario, solo la carpeta.',
      ask: '¿Cada una es SPA o App?',
    },
    apps: {
      about:
        'Una app, una audiencia en la API y los permisos de cada una. La app de inicio de sesión siempre se crea.',
      ask: '¿Qué apps tiene el producto?',
      options: {
        backoffice: {
          hint: 'Tu equipo, viéndolo todo.',
          label: 'Backoffice',
        },
        console: {
          hint: 'Quienes trabajan en la empresa cliente.',
          label: 'Gestión web',
        },
        customer: {
          hint: 'Quien compra o usa el servicio. Por ahora solo se crea su carpeta.',
          label: 'App del usuario',
        },
      },
    },
    audit: {
      about: 'Un domain propio, junto a IAM, con la pantalla de historial.',
      ask: '¿Guardar el historial de quién hizo qué?',
      options: {
        no: {
          hint: 'Lo que ocurra antes de activarlo no se recupera.',
          label: 'No',
        },
        yes: {
          label: 'Sí',
        },
      },
    },
    base_locale: {
      about:
        'El idioma de referencia; los demás se comparan con él. Difícil de cambiar después.',
      ask: 'Idioma principal',
    },
    cache_store: {
      about:
        'Nada por ahora. Queda guardado para cuando el proyecto lo necesite.',
      ask: 'Si el proyecto necesita caché, ¿usar Redis?',
      options: {
        dynamodb: {
          label: 'No, DynamoDB',
        },
        redis: {
          hint: 'Solo se crea en el primer uso.',
          label: 'Sí, Redis',
        },
      },
    },
    channels: {
      about: 'El canal, las preferencias de la persona y un ejemplo de aviso.',
      ask: '¿Por dónde avisar a la persona?',
      options: {
        email: {
          label: 'Correo electrónico',
        },
        in_app: {
          label: 'Campana dentro de la app',
        },
        push: {
          label: 'Push en el móvil',
        },
        realtime: {
          hint: 'El servidor avisa a una app al momento. La pantalla web vuelve a leer cada 30 segundos.',
          label: 'Tiempo real',
        },
        whatsapp: {
          label: 'WhatsApp (Meta)',
        },
      },
    },
    color: {
      about:
        'El tema de las apps y de los correos. El color del texto encima sale solo.',
      ask: 'Color principal',
      options: {
        '#1D4ED8': {
          label: 'Azul',
        },
        '#6D28D9': {
          label: 'Morado',
        },
        '#14161B': {
          label: 'Negro',
        },
        '#047857': {
          label: 'Verde',
        },
        '#BE185D': {
          label: 'Rosa',
        },
        '#C2410C': {
          label: 'Naranja',
        },
      },
      typed: '¿Qué color? Ej.: #0B6B57',
    },
    contact: {
      about:
        'La columna, el índice único y el campo en las pantallas. Difícil de cambiar después.',
      ask: '¿Qué contacto es obligatorio en la cuenta?',
      options: {
        both: {
          label: 'Los dos',
        },
        email: {
          label: 'Correo electrónico',
        },
        phone: {
          label: 'Móvil',
        },
      },
    },
    content_inputs: {
      about: 'Sin esto, solo se traducen los textos del sistema.',
      ask: '¿Entonces el formulario tiene un campo para cada idioma?',
      options: {
        no: {
          hint: 'Lo que está en la base de datos queda como se escribió.',
          label: 'No, un solo campo',
        },
        yes: {
          hint: 'La base de datos guarda un texto por idioma.',
          label: 'Sí, la persona escribe en cada idioma',
        },
      },
    },
    content_translation: {
      about: 'La persona escribe una vez y la IA traduce en segundo plano.',
      ask: '¿Traducir con IA lo que escriben las personas?',
      options: {
        no: {
          label: 'No',
        },
        yes: {
          label: 'Sí',
        },
      },
    },
    conversation_locale: {
      about: 'El idioma de las preguntas, los errores y el resumen.',
      ask: '¿En qué idioma quieres continuar?',
    },
    country: {
      about:
        'Código telefónico, moneda, zona horaria y formato de dirección por defecto.',
      ask: 'País principal',
      options: {
        BR: {
          label: 'Brasil',
        },
        PT: {
          label: 'Portugal',
        },
        US: {
          label: 'Estados Unidos',
        },
      },
      typed: '¿Qué país? Dos letras, como AR',
    },
    customer_entry: {
      about: 'El registro del usuario final y la ficha creada por el equipo.',
      ask: '¿Cómo obtiene una cuenta el usuario final?',
      options: {
        both: {
          label: 'Los dos',
        },
        self: {
          label: 'Se registra él mismo',
        },
        team: {
          label: 'El equipo lo registra y él asume la cuenta',
        },
      },
    },
    domain: {
      about: 'Las direcciones de las apps y el remitente de los correos.',
      ask: 'Dominio del producto',
      options: {
        '': {
          label: 'Decidir después',
        },
      },
      typed: '¿Qué dominio? Ej.: acme.com',
    },
    email_code: {
      about: 'El código, los límites de intentos y el cambio de correo.',
      ask: '¿Confirmar el correo con un código?',
      options: {
        before: {
          label: 'Sí, en el registro',
        },
        later: {
          label: 'Sí, después, en el perfil',
        },
        none: {
          label: 'No se confirma',
        },
      },
    },
    email_provider: {
      about: 'El remitente, el dominio y las claves.',
      ask: '¿Quién envía los correos?',
      options: {
        ses: {
          label: 'AWS SES',
        },
        smtp: {
          label: 'SMTP de otro servicio',
        },
      },
    },
    hosting: {
      about: 'La declaración de la infra y los workflows de publicación.',
      ask: '¿Dónde funcionan la API y la base de datos?',
      options: {
        host: {
          hint: 'La más barata.',
          label: 'Un solo servidor',
        },
        managed: {
          hint: 'Más cara, más fácil de crecer.',
          label: 'Servicios gestionados (Fargate y RDS)',
        },
        serverless: {
          hint: 'Aún no se ha publicado en ningún proyecto.',
          label: 'API en Lambda',
        },
      },
    },
    idempotency_store: {
      about:
        'Siempre activa: una petición repetida no cobra ni crea dos veces. Solo cambia el lugar.',
      ask: 'Idempotencia: ¿DynamoDB o Redis?',
      options: {
        dynamodb: {
          hint: 'Se paga por uso, sin coste en reposo.',
          label: 'DynamoDB',
        },
        redis: {
          hint: 'Un servidor más. Los workers siguen en DynamoDB.',
          label: 'Redis',
        },
      },
    },
    install: {
      about: 'Ejecuta pnpm install al final.',
      ask: '¿Instalar las dependencias ahora?',
      options: {
        no: {
          label: 'No',
        },
        yes: {
          label: 'Sí',
        },
      },
    },
    invite_channels: {
      about: 'El envío y el contacto que se pide a quien invita. Vale 7 días.',
      ask: '¿Por dónde llega la invitación?',
      options: {
        email: {
          label: 'Correo electrónico',
        },
        link: {
          hint: 'Quien invita lo copia y lo manda por donde quiera.',
          label: 'Enlace para copiar',
        },
        whatsapp: {
          label: 'WhatsApp',
        },
      },
    },
    invite_scope: {
      about: 'El alcance del rol de quien entra.',
      ask: '¿Para dónde vale la invitación?',
      options: {
        organization: {
          label: 'Toda la empresa',
        },
        workspaces: {
          label: 'Quien invita elige el local',
        },
      },
    },
    invite_send: {
      about: 'La regla de envío y lo que pregunta la pantalla de invitación.',
      ask: 'Con correo y WhatsApp, ¿por cuál enviar?',
      options: {
        both: {
          hint: 'A todo contacto indicado.',
          label: 'Por los dos',
        },
        choose: {
          label: 'Quien invita elige',
        },
      },
    },
    locales: {
      about: 'Textos de pantallas, errores y mensajes en cada idioma.',
      ask: 'Idiomas de la interfaz',
    },
    lock_store: {
      about:
        'Nada por ahora. La disputa por datos de la base usa siempre el bloqueo de Postgres.',
      ask: 'Y para bloqueo externo o límite de peticiones, ¿usar Redis?',
      options: {
        dynamodb: {
          label: 'No, DynamoDB',
        },
        redis: {
          hint: 'Solo se crea en el primer uso.',
          label: 'Sí, Redis',
        },
      },
    },
    name: {
      about: 'Carpeta, paquetes y nombres en AWS. Difícil de cambiar después.',
      ask: 'Nombre del repositorio',
    },
    organization_entry: {
      about:
        'El registro abierto o solo la creación por parte de la operación.',
      ask: '¿Cómo entra una empresa al producto?',
      options: {
        invite: {
          label: 'Solo por invitación de la operación',
        },
        self: {
          label: 'Registro abierto',
        },
      },
    },
    other_apps: {
      about: 'Cada una se convierte en una app y una audiencia en la API.',
      ask: '¿Hay otras apps?',
      options: {
        checkout: {
          hint: 'SPA, para el usuario final.',
          label: 'Checkout',
        },
        management: {
          hint: 'App, para el equipo de la empresa.',
          label: 'Gestión en el móvil',
        },
        partner: {
          hint: 'SPA, para el equipo de la empresa.',
          label: 'Socios',
        },
      },
      typed: '¿Qué apps? Nombres en inglés, separados por comas',
    },
    other_contact: {
      about: 'El campo opcional en el perfil, o nada.',
      ask: '¿Y el otro contacto?',
      options: {
        none: {
          label: 'No se usa',
        },
        optional: {
          label: 'Opcional',
        },
      },
    },
    phone_code: {
      about:
        'El código por WhatsApp. El número solo se guarda después de comprobarlo.',
      ask: '¿Confirmar el móvil con un código?',
      options: {
        before: {
          label: 'Sí, por WhatsApp',
        },
        none: {
          hint: 'Pasa a ser solo un dato de contacto.',
          label: 'No se confirma',
        },
      },
    },
    product: {
      about: 'El nombre en las pantallas, en los correos y en el blueprint.',
      ask: 'Nombre del producto',
    },
    recovery: {
      about: 'El código de recuperación y la pantalla.',
      ask: '¿Por dónde recuperar la contraseña?',
      options: {
        both: {
          label: 'La persona elige',
        },
        email: {
          label: 'Correo electrónico',
        },
        phone: {
          label: 'WhatsApp',
        },
      },
    },
    region: {
      about: 'Dónde quedan los datos. Difícil de cambiar después.',
      ask: 'Región de AWS',
      options: {
        'sa-east-1': {
          hint: 'La más cercana a Brasil.',
          label: 'São Paulo',
        },
        'us-east-1': {
          label: 'Virginia',
        },
      },
    },
    search_store: {
      about:
        'Nada por ahora. Queda guardado para cuando el proyecto lo necesite.',
      ask: 'Si el proyecto necesita búsqueda por texto, ¿qué usar?',
      options: {
        opensearch: {
          hint: 'Volumen grande. Es un servidor más.',
          label: 'OpenSearch',
        },
        postgres: {
          hint: 'Sin servidor extra.',
          label: 'Postgres',
        },
      },
    },
    sign_in: {
      about: 'Las pantallas, las rutas y las sesiones de cada forma de entrar.',
      ask: '¿Cómo inicia sesión la persona?',
      options: {
        apple: {
          label: 'Apple',
        },
        email_code: {
          label: 'Código por correo',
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
          label: 'Contraseña',
        },
        phone_code: {
          label: 'Código por WhatsApp',
        },
      },
    },
    skills: {
      about: 'Las reglas de Turystack que sigue el agente.',
      ask: '¿Instalar las skills para qué agente?',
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
        'Cada entorno tiene su propia base de datos y direcciones, y la versión pasa de uno a otro hasta producción.',
      ask: '¿Qué entornos en la nube, además de producción?',
      options: {
        dev: {
          label: 'Desarrollo (dev)',
        },
        stg: {
          label: 'Preproducción (stg)',
        },
      },
      typed:
        '¿Qué entornos? Tres letras cada uno, separados por comas, como tst, hml, sbx',
    },
    tenancy: {
      about:
        'Lo que ve cada sesión y a quién se ligan los roles. Difícil de cambiar después.',
      ask: '¿De quién son los datos?',
      options: {
        organizations: {
          hint: 'Quien entra trabaja en una empresa.',
          label: 'De una empresa',
        },
        users: {
          hint: 'Sin empresa ni local. Los roles y permisos son del usuario.',
          label: 'Solo de la propia persona',
        },
        workspaces: {
          hint: 'Ej.: una escuela con tres sedes.',
          label: 'De una empresa con varios locales',
        },
      },
    },
    translation_provider: {
      about: 'La clave y el modelo que usa el worker.',
      ask: '¿Qué IA traduce?',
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
    account_without_email: 'La cuenta no tiene correo electrónico.',
    account_without_phone: 'La cuenta no tiene móvil.',
    needs_backoffice:
      'Necesita el backoffice, donde la operación crea la empresa.',
    needs_email_code: 'Necesita el correo confirmado con un código.',
    needs_native_app: 'Necesita una app nativa.',
    needs_phone_code: 'Necesita el móvil confirmado por WhatsApp.',
    no_company: 'Los datos son de la persona: no hay empresa.',
    sends_email_codes: 'envía los códigos por correo',
    sends_invitation: 'envía la invitación',
    sends_phone_codes: 'envía los códigos del móvil',
  },
  recommended: 'recomendado',
  summary: 'Resumen',
  summaryLabels: {
    apps: 'Apps',
    audit: 'Historial',
    channels: 'Avisos',
    color: 'Color',
    contact: 'Cuenta',
    hosting: 'Alojamiento',
    idempotency_store: 'Idempotencia',
    invite_channels: 'Invitación',
    locales: 'Idiomas',
    name: 'Repositorio',
    other_apps: 'Otras apps',
    product: 'Producto',
    region: 'Región',
    sign_in: 'Entra con',
    stages: 'Entornos',
    tenancy: 'Datos',
  },
  typeOther: 'Escribir otro',
  warnings: {
    apple_with_social:
      'Con una app en iPhone e inicio de sesión de terceros, la tienda suele pedir también el de Apple.',
    link_forwarded:
      'Un enlace copiado se puede reenviar: al aceptar, la persona escribe un código enviado al contacto invitado.',
    phone_after_social:
      'El inicio de sesión de terceros no informa el móvil: la persona completa el perfil en el primer acceso.',
    redis_cost:
      'Redis nace con el proyecto: un servidor más, con coste fijo cada mes.',
    serverless_unproven:
      'La API en Lambda aún no se ha publicado en ningún proyecto.',
    ses_sandbox:
      'AWS debe habilitar el envío de correo a cualquier dirección antes de publicar.',
    stage_cost: 'Cada entorno en la nube tiene su propio coste.',
    whatsapp_account:
      'WhatsApp: abre la cuenta en Meta y aprueba las plantillas de mensajes antes de publicar.',
  },
  warningsTitle: 'Atención',
}
