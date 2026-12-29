import type { CreateCopy } from './types.js'

export const PT_BR_COPY: CreateCopy = {
  accounts: 'Contas para abrir',
  active: 'Criar',
  alwaysOn: 'Sempre ligado',
  appAccess: {
    private: 'Privado, sempre pede login',
    public: 'Público, há telas abertas sem login',
  },
  appAccessAbout: 'No público, só a área que precisa de uma pessoa pede login.',
  appAccessAsk: 'O app "{app}" é privado ou público?',
  appPeople: {
    customer: 'Usuário final',
    platform: 'A sua equipe',
    team: 'Equipe da empresa',
  },
  appPeopleAsk: 'Quem usa o app "{app}"?',
  appPlatform: {
    both: 'SPA e App',
    native: 'App (nativo)',
    web: 'SPA (web)',
  },
  appPlatformAsk: 'O app "{app}" é SPA ou App?',
  cancelled: 'Criação cancelada.',
  confirm: 'Criar este repositório?',
  groups: {
    content: 'Conteúdo e histórico',
    conversation: 'Antes de tudo',
    hosting: 'Hospedagem',
    invitation: 'Convite da equipe',
    notices: 'Avisos',
    people: 'Quem usa',
    project: 'Projeto',
    sign_in: 'Conta e login',
    storage: 'Onde guardar',
    tools: 'Ferramentas',
  },
  inactive: 'Cancelar',
  intro:
    'Setas escolhem, Espaço marca nas listas, Enter confirma. Só Enter aceita o recomendado, que vem primeiro.',
  none: 'nenhum',
  notBuilt: 'O CLI ainda não gera estas respostas. Elas ficam gravadas:',
  problems: {
    app_name:
      'Nome de app inválido ou já usado: {values}. Use letras minúsculas, sem acento nem espaço.',
    apps_empty: 'Escolha ou digite ao menos um app.',
    color: 'A cor usa o formato #0B6B57.',
    country: 'O país usa duas letras maiúsculas, como AR.',
    domain: 'O domínio usa o formato acme.com.br, sem https.',
    invite_empty: 'Escolha ao menos um caminho para o convite.',
    locales_empty: 'Escolha ao menos um idioma.',
    name: 'O nome do repositório usa letras minúsculas, números e hífen, começando por letra.',
    recovery_impossible:
      'Com senha, algum contato precisa ser confirmado para dar para recuperá-la.',
    sign_in_empty: 'Escolha ao menos uma forma de entrar.',
    sign_in_unreachable:
      'Um código para um contato que a conta pode não ter não deixa ninguém entrar na primeira vez: escolha também senha, um provedor social ou o código de um contato obrigatório.',
    stage_name:
      'Nome de ambiente inválido: {values}. Use exatamente três letras minúsculas, como tst, hml, sbx.',
  },
  questions: {
    app_details: {
      about:
        'SPA gera o app web. App é nativo: gera só a audiência e o contrato na API. Do app do usuário, só a pasta.',
      ask: 'Cada um é SPA ou App?',
    },
    apps: {
      about:
        'Um app, uma audiência na API e as permissões de cada um. O app de login nasce sempre.',
      ask: 'Quais apps o produto tem?',
      options: {
        backoffice: {
          hint: 'A sua equipe, vendo tudo.',
          label: 'Backoffice',
        },
        console: {
          hint: 'Quem trabalha na empresa cliente.',
          label: 'Gestão web',
        },
        customer: {
          hint: 'Quem compra ou usa o serviço. Por enquanto só a pasta dele é criada.',
          label: 'App do usuário',
        },
      },
    },
    audit: {
      about: 'Um domain próprio, ao lado do IAM, com a tela de histórico.',
      ask: 'Guardar o histórico de quem fez o quê?',
      options: {
        no: {
          hint: 'O que acontecer antes de ligar não se recupera.',
          label: 'Não',
        },
        yes: {
          label: 'Sim',
        },
      },
    },
    base_locale: {
      about:
        'O idioma de referência; os outros são conferidos contra ele. Difícil mudar depois.',
      ask: 'Idioma principal',
    },
    cache_store: {
      about: 'Nada agora. Fica gravado para quando o projeto precisar.',
      ask: 'Se o projeto precisar de cache, usar Redis?',
      options: {
        dynamodb: {
          label: 'Não, DynamoDB',
        },
        redis: {
          hint: 'Só é criado no primeiro uso.',
          label: 'Sim, Redis',
        },
      },
    },
    channels: {
      about: 'O canal, as preferências da pessoa e um exemplo de aviso.',
      ask: 'Por onde avisar a pessoa?',
      options: {
        email: {
          label: 'E-mail',
        },
        in_app: {
          label: 'Sino dentro do app',
        },
        push: {
          label: 'Push no celular',
        },
        realtime: {
          hint: 'O servidor avisa um app na hora. A tela web relê a cada 30 segundos.',
          label: 'Tempo real',
        },
        whatsapp: {
          label: 'WhatsApp (Meta)',
        },
      },
    },
    color: {
      about:
        'O tema dos apps e dos e-mails. A cor do texto por cima sai sozinha.',
      ask: 'Cor principal',
      options: {
        '#1D4ED8': {
          label: 'Azul',
        },
        '#6D28D9': {
          label: 'Roxo',
        },
        '#14161B': {
          label: 'Preto',
        },
        '#047857': {
          label: 'Verde',
        },
        '#BE185D': {
          label: 'Rosa',
        },
        '#C2410C': {
          label: 'Laranja',
        },
      },
      typed: 'Qual cor? Ex.: #0B6B57',
    },
    contact: {
      about:
        'A coluna, o índice único e o campo nas telas. Difícil mudar depois.',
      ask: 'Qual contato é obrigatório na conta?',
      options: {
        both: {
          label: 'Os dois',
        },
        email: {
          label: 'E-mail',
        },
        phone: {
          label: 'Celular',
        },
      },
    },
    content_inputs: {
      about: 'Sem isso, só os textos do sistema são traduzidos.',
      ask: 'Então o formulário tem um campo para cada idioma?',
      options: {
        no: {
          hint: 'O que está no banco fica como foi escrito.',
          label: 'Não, um campo só',
        },
        yes: {
          hint: 'O banco guarda um texto por idioma.',
          label: 'Sim, a pessoa escreve em cada idioma',
        },
      },
    },
    content_translation: {
      about: 'A pessoa escreve uma vez, e a IA traduz em segundo plano.',
      ask: 'Traduzir por IA o que as pessoas escrevem?',
      options: {
        no: {
          label: 'Não',
        },
        yes: {
          label: 'Sim',
        },
      },
    },
    conversation_locale: {
      about: 'O idioma das perguntas, dos erros e do resumo.',
      ask: 'Em qual idioma quer seguir?',
    },
    country: {
      about: 'Código de telefone, moeda, fuso e formato de endereço padrão.',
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
      typed: 'Qual país? Duas letras, como AR',
    },
    customer_entry: {
      about: 'O cadastro do usuário final e a ficha criada pela equipe.',
      ask: 'Como o usuário final ganha uma conta?',
      options: {
        both: {
          label: 'Os dois',
        },
        self: {
          label: 'Ele mesmo se cadastra',
        },
        team: {
          label: 'A equipe cadastra e ele assume a conta',
        },
      },
    },
    domain: {
      about: 'Os endereços dos apps e o remetente dos e-mails.',
      ask: 'Domínio do produto',
      options: {
        '': {
          label: 'Decidir depois',
        },
      },
      typed: 'Qual domínio? Ex.: acme.com.br',
    },
    email_code: {
      about: 'O código, os limites de tentativa e a troca de e-mail.',
      ask: 'Confirmar o e-mail com um código?',
      options: {
        before: {
          label: 'Sim, no cadastro',
        },
        later: {
          label: 'Sim, depois, no perfil',
        },
        none: {
          label: 'Não confirma',
        },
      },
    },
    email_provider: {
      about: 'O remetente, o domínio e as chaves.',
      ask: 'Quem envia os e-mails?',
      options: {
        ses: {
          label: 'AWS SES',
        },
        smtp: {
          label: 'SMTP de outro serviço',
        },
      },
    },
    hosting: {
      about: 'A declaração da infra e os workflows de publicação.',
      ask: 'Onde a API e o banco rodam?',
      options: {
        host: {
          hint: 'O mais barato.',
          label: 'Um servidor só',
        },
        managed: {
          hint: 'Mais caro, mais fácil de crescer.',
          label: 'Serviços gerenciados (Fargate e RDS)',
        },
        serverless: {
          hint: 'Ainda não foi publicado em nenhum projeto.',
          label: 'API em Lambda',
        },
      },
    },
    idempotency_store: {
      about:
        'Sempre ligada: um pedido repetido não cobra nem cria duas vezes. Só o lugar muda.',
      ask: 'Idempotência: DynamoDB ou Redis?',
      options: {
        dynamodb: {
          hint: 'Pago por uso, sem custo parado.',
          label: 'DynamoDB',
        },
        redis: {
          hint: 'Um servidor a mais. Os workers continuam no DynamoDB.',
          label: 'Redis',
        },
      },
    },
    install: {
      about: 'Roda pnpm install no fim.',
      ask: 'Instalar as dependências agora?',
      options: {
        no: {
          label: 'Não',
        },
        yes: {
          label: 'Sim',
        },
      },
    },
    invite_channels: {
      about: 'O envio e o contato pedido a quem convida. Vale 7 dias.',
      ask: 'Por onde o convite chega?',
      options: {
        email: {
          label: 'E-mail',
        },
        link: {
          hint: 'Quem convida copia e manda por onde quiser.',
          label: 'Link para copiar',
        },
        whatsapp: {
          label: 'WhatsApp',
        },
      },
    },
    invite_scope: {
      about: 'O alcance do papel de quem entra.',
      ask: 'O convite vale para onde?',
      options: {
        organization: {
          label: 'A empresa inteira',
        },
        workspaces: {
          label: 'Quem convida escolhe o local',
        },
      },
    },
    invite_send: {
      about: 'A regra de envio e o que a tela de convite pergunta.',
      ask: 'Com e-mail e WhatsApp, por qual enviar?',
      options: {
        both: {
          hint: 'Em todo contato informado.',
          label: 'Pelos dois',
        },
        choose: {
          label: 'Quem convida escolhe',
        },
      },
    },
    locales: {
      about: 'Textos de telas, erros e mensagens em cada idioma.',
      ask: 'Idiomas da interface',
    },
    lock_store: {
      about:
        'Nada agora. Disputa por dado do banco usa sempre a trava do Postgres.',
      ask: 'E para trava externa ou limite de pedidos, usar Redis?',
      options: {
        dynamodb: {
          label: 'Não, DynamoDB',
        },
        redis: {
          hint: 'Só é criado no primeiro uso.',
          label: 'Sim, Redis',
        },
      },
    },
    name: {
      about: 'Pasta, pacotes e nomes na AWS. Difícil mudar depois.',
      ask: 'Nome do repositório',
    },
    organization_entry: {
      about: 'O cadastro aberto ou só a criação pela operação.',
      ask: 'Como uma empresa entra no produto?',
      options: {
        invite: {
          label: 'Só por convite da operação',
        },
        self: {
          label: 'Cadastro aberto',
        },
      },
    },
    other_apps: {
      about: 'Cada um vira um app e uma audiência na API.',
      ask: 'Tem outros apps?',
      options: {
        checkout: {
          hint: 'SPA, para o usuário final.',
          label: 'Checkout',
        },
        management: {
          hint: 'App, para a equipe da empresa.',
          label: 'Gestão no celular',
        },
        partner: {
          hint: 'SPA, para a equipe da empresa.',
          label: 'Parceiros',
        },
      },
      typed: 'Quais apps? Nomes em inglês, separados por vírgula',
    },
    other_contact: {
      about: 'O campo opcional no perfil, ou nada.',
      ask: 'E o outro contato?',
      options: {
        none: {
          label: 'Não usa',
        },
        optional: {
          label: 'Opcional',
        },
      },
    },
    phone_code: {
      about: 'O código por WhatsApp. O número só é gravado depois de provado.',
      ask: 'Confirmar o celular com um código?',
      options: {
        before: {
          label: 'Sim, por WhatsApp',
        },
        none: {
          hint: 'Vira só um dado de contato.',
          label: 'Não confirma',
        },
      },
    },
    product: {
      about: 'O nome nas telas, nos e-mails e no blueprint.',
      ask: 'Nome do produto',
    },
    recovery: {
      about: 'O código de recuperação e a tela.',
      ask: 'Recuperar a senha por onde?',
      options: {
        both: {
          label: 'A pessoa escolhe',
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
      about: 'Onde os dados ficam. Difícil mudar depois.',
      ask: 'Região da AWS',
      options: {
        'sa-east-1': {
          hint: 'Mais perto do Brasil.',
          label: 'São Paulo',
        },
        'us-east-1': {
          label: 'Virgínia',
        },
      },
    },
    search_store: {
      about: 'Nada agora. Fica gravado para quando o projeto precisar.',
      ask: 'Se o projeto precisar de busca por texto, usar o quê?',
      options: {
        opensearch: {
          hint: 'Volume grande. É um servidor a mais.',
          label: 'OpenSearch',
        },
        postgres: {
          hint: 'Sem servidor a mais.',
          label: 'Postgres',
        },
      },
    },
    sign_in: {
      about: 'As telas, as rotas e as sessões de cada forma de entrar.',
      ask: 'Como a pessoa entra?',
      options: {
        apple: {
          label: 'Apple',
        },
        email_code: {
          label: 'Código por e-mail',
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
          label: 'Senha',
        },
        phone_code: {
          label: 'Código por WhatsApp',
        },
      },
    },
    skills: {
      about: 'As regras do Turystack que o agente segue.',
      ask: 'Instalar as skills para qual agente?',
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
        'Cada ambiente tem banco e endereços próprios, e a versão passa de um para o outro até produção.',
      ask: 'Quais ambientes na nuvem, além de produção?',
      options: {
        dev: {
          label: 'Desenvolvimento (dev)',
        },
        stg: {
          label: 'Homologação (stg)',
        },
      },
      typed:
        'Quais ambientes? Três letras cada, separados por vírgula, como tst, hml, sbx',
    },
    tenancy: {
      about:
        'O que cada sessão enxerga e a quem os papéis se ligam. Difícil mudar depois.',
      ask: 'De quem são os dados?',
      options: {
        organizations: {
          hint: 'Quem entra trabalha em uma empresa.',
          label: 'De uma empresa',
        },
        users: {
          hint: 'Sem empresa nem local. Papéis e permissões são do usuário.',
          label: 'Só da própria pessoa',
        },
        workspaces: {
          hint: 'Ex.: uma escola com três unidades.',
          label: 'De uma empresa com vários locais',
        },
      },
    },
    translation_provider: {
      about: 'A chave e o modelo usado pelo worker.',
      ask: 'Qual IA traduz?',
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
    account_without_email: 'A conta não tem e-mail.',
    account_without_phone: 'A conta não tem celular.',
    needs_backoffice: 'Precisa do backoffice, onde a operação cria a empresa.',
    needs_email_code: 'Precisa do e-mail confirmado por código.',
    needs_native_app: 'Precisa de um app nativo.',
    needs_phone_code: 'Precisa do celular confirmado por WhatsApp.',
    no_company: 'Os dados são da pessoa: não há empresa.',
    sends_email_codes: 'envia os códigos por e-mail',
    sends_invitation: 'envia o convite',
    sends_phone_codes: 'envia os códigos do celular',
  },
  recommended: 'recomendado',
  summary: 'Resumo',
  summaryLabels: {
    apps: 'Apps',
    audit: 'Histórico',
    channels: 'Avisos',
    color: 'Cor',
    contact: 'Conta',
    hosting: 'Hospedagem',
    idempotency_store: 'Idempotência',
    invite_channels: 'Convite',
    locales: 'Idiomas',
    name: 'Repositório',
    other_apps: 'Outros apps',
    product: 'Produto',
    region: 'Região',
    sign_in: 'Entra com',
    stages: 'Ambientes',
    tenancy: 'Dados',
  },
  typeOther: 'Digitar outro',
  warnings: {
    apple_with_social:
      'Com app no iPhone e login de terceiros, a loja costuma pedir também o da Apple.',
    link_forwarded:
      'Link copiado pode ser repassado: ao aceitar, a pessoa digita um código enviado ao contato convidado.',
    phone_after_social:
      'O login de terceiros não informa o celular: a pessoa completa o perfil no primeiro acesso.',
    redis_cost:
      'O Redis já nasce com o projeto: um servidor a mais, com custo fixo todo mês.',
    serverless_unproven:
      'API em Lambda ainda não foi publicada em nenhum projeto.',
    ses_sandbox:
      'A AWS precisa liberar o envio de e-mail para qualquer endereço antes de publicar.',
    stage_cost: 'Cada ambiente na nuvem tem o seu próprio custo.',
    whatsapp_account:
      'WhatsApp: abra a conta na Meta e aprove os modelos de mensagem antes de publicar.',
  },
  warningsTitle: 'Atenção',
}
