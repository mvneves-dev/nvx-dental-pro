# NVX Dental Pro

**Da primeira consulta ao repasse do dentista, com histórico clínico e financeiro por paciente.**

![React](https://img.shields.io/badge/React-19-18181b?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-7-646cff?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-0e7490?logo=tailwindcss&logoColor=white)
![Recharts](https://img.shields.io/badge/Recharts-3-047857)

## Visão geral

O NVX Dental Pro 2.0 é uma plataforma de gestão odontológica com arquitetura de produto SaaS B2B. Seis módulos conectam a agenda multi-cadeira, o prontuário 360°, a produção clínica e o caixa. A aplicação roda integralmente no navegador, com persistência validada em `localStorage` e controle de acesso por perfil (RBAC).

O fluxo começa na agenda. Ao abrir o prontuário, o dentista pode selecionar as faces de um dente, montar um orçamento e encaminhá-lo para aprovação. A aprovação gera as parcelas no caixa. A conclusão de cada procedimento alimenta o extrato do profissional responsável. Assim, produção e recebimento seguem eventos diferentes.

## Módulos e diferenciais técnicos

### 1. Visão Geral

O painel muda conforme o perfil. A administração acompanha receitas, despesas, margem, ocupação e conversão. O dentista consulta a própria produção por categoria. A recepção acompanha a espera, os encaixes e a ocupação por consultório. Gráficos responsivos em Recharts complementam as listas de consultas, próteses e cobranças. A paleta de comandos (`Ctrl+K`) localiza módulos, pacientes e agendamentos.

### 2. Agenda Inteligente

A Super Agenda oferece visões de dia, semana, mês e lista. A grade permite mover consultas por arraste (drag-and-drop) e redimensionar a duração. O resolvedor de conflitos considera horários ocupados e bloqueios, sugere intervalos livres e reserva a sobreposição de urgência aos perfis autorizados.

A sala de espera registra o tempo desde a chegada. A fila de encaixe prioriza urgências e permite converter uma solicitação em consulta. Links do WhatsApp abrem mensagens preenchidas para confirmação. A agenda também pode ser exportada em CSV ou impressa em A4.

### 3. Pacientes e Prontuário 360°

O odontograma FDI representa 32 dentes permanentes com cinco faces por dente. A seleção alimenta os itens do plano de tratamento. O prontuário reúne anamnese, alertas, evolução, orçamentos, consultas e histórico financeiro conforme o perfil.

**Documentos A4** incluem receituário, atestado e proposta de orçamento. Uma trava compara o texto da prescrição com alertas cadastrados para penicilina, amoxicilina e dipirona. A verificação é limitada a esses termos e exige revisão profissional. A impressão isola o documento da interface.

### 4. Financeiro e Repasses

O caixa separa receitas e despesas, registra baixas por método de pagamento e permite reabertura. O pipeline mostra o valor em negociação e a proporção de planos que saíram do rascunho. Cada proposta abre a aba de planos do respectivo paciente.

O parcelamento usa centavos inteiros e concentra o resíduo na primeira parcela. Por exemplo, R$ 100,00 em três vezes gera R$ 33,34, R$ 33,33 e R$ 33,33.

O repasse considera os itens concluídos de cada profissional. A comissão cadastrada incide sobre a produção bruta menos o custo de laboratório dos itens. O extrato detalha os valores por procedimento, com exportação CSV e impressão A4 para assinatura.

### 5. Prótese e Recall

Os pedidos registram laboratório, dentes, envio, prazo e etapa até a instalação. O radar separa retornos vencidos dos previstos para os próximos 30 dias. A estimativa de receita usa o preço de profilaxia ou avaliação do catálogo. A equipe pode abrir o WhatsApp, adiar o retorno em seis meses ou iniciar um agendamento com o próximo horário livre.

### 6. Configurações e Backup

A administração define expediente, cadeira, intervalo e comissão de cada dentista, mantém o catálogo de procedimentos e configura os dados da clínica. A importação valida o JSON antes da substituição. A restauração da demonstração exige confirmação e recria os dados com datas relativas ao dia atual.

## Atalhos de teclado e produtividade

| Tecla | Ação |
| --- | --- |
| `Ctrl+K` | Abrir ou fechar a paleta de comandos |
| `N` | Novo agendamento |
| `T` | Voltar para hoje |
| `1–4` | Alternar entre dia, semana, mês e lista |
| `←` / `→` | Recuar ou avançar um período |
| `Esc` | Fechar o painel ou diálogo ativo |

Os atalhos da agenda ficam suspensos durante a edição de campos.

## Perfis de acesso (RBAC)

| Perfil | Operação | Financeiro | Configurações |
| --- | --- | --- | --- |
| Administrador da Clínica | Todas as agendas, prontuários, pedidos e retornos | Caixa completo, pipeline e todos os repasses | Equipe, catálogo, clínica e backup |
| Dentista | Agenda e pedidos próprios, prontuários e retornos vinculados | Apenas o próprio repasse | Sem acesso |
| Recepção | Agenda da clínica, cadastros, próteses e retornos | Receitas e pipeline | Sem acesso |

O seletor de perfil permite avaliar as permissões na interface e nas operações do store. Esta versão de portfólio usa dados de demonstração. O navegador mantém uma cópia local da base, sem autenticação remota ou sincronização entre dispositivos. Use dados fictícios. O backup JSON inclui os registros clínicos e financeiros.

## Arquitetura e estrutura de pastas

`useDentalStoreV2` centraliza as mutações, verifica permissões e valida o estado antes da gravação. `dentalEngine.ts` concentra as regras de agenda, ocupação, parcelamento e repasse. O Vite separa React, Lucide e Recharts em arquivos próprios. Os quatro módulos de gestão e acompanhamento são carregados sob demanda com `React.lazy` e `Suspense`.

```text
src/
├── App.tsx
├── main.tsx
├── index.css
├── components/
│   ├── agenda/
│   ├── dashboard/
│   ├── finance/
│   ├── layout/
│   ├── patients/
│   │   └── record/
│   ├── prosthetics/
│   ├── settings/
│   └── ui/
├── data/
│   ├── clinicalCatalog.ts
│   └── seedDataV2.ts
├── hooks/
│   └── useDentalStoreV2.ts
├── types/
│   └── dentalFoundation.ts
└── utils/
    ├── dentalEngine.ts
    ├── exportCsv.ts
    ├── format.ts
    └── validateDentalState.ts
```

## Como rodar localmente

Com Git, Node.js 22.12+ e npm instalados, execute os comandos abaixo.

```bash
git clone https://github.com/mvneves-dev/nvx-dental-pro.git
cd nvx-dental-pro
npm install
npm run dev
```

Para verificar os tipos e gerar a versão de produção em `dist/`, execute na raiz do projeto.

```bash
npx tsc --noEmit
npm run build
```

## Autor

[**Marcus Vinícius Neves**](https://github.com/mvneves-dev)
