# NVX Dental Pro

Sistema de gestão odontológica em React, com dados locais no navegador.

![React 19](https://img.shields.io/badge/React-19-087f75?style=flat-square) ![TypeScript 5](https://img.shields.io/badge/TypeScript-5-087f75?style=flat-square) ![Vite 7](https://img.shields.io/badge/Vite-7-087f75?style=flat-square) ![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-087f75?style=flat-square)

## Visão geral

O NVX Dental Pro é um projeto de portfólio inspirado nos fluxos de trabalho do Simples Dental. Uma clínica fictícia permite acompanhar o percurso completo de um paciente, da oportunidade e do agendamento até o prontuário, a aprovação do tratamento e o recebimento. O aplicativo roda no navegador e usa `localStorage` para armazenar dados estruturados e preservar as alterações entre sessões.

O seletor de perfil simula permissões de acesso. Dados e permissões vivem no próprio navegador, por isso esta versão se destina a demonstrações com dados fictícios.

## Módulos implementados

| Módulo | Fluxos disponíveis |
| --- | --- |
| Dashboard e meta | Indicadores de consultas, faturamento, conversão e inadimplência, meta mensal, estoque crítico, retornos e aniversários. |
| Agenda inteligente | Visões diária e semanal, cadeiras, bloqueios, conflitos de horário, fila de espera, encaixes e confirmação individual por WhatsApp. |
| Prontuário | Anamnese, odontograma FDI de 32 dentes em SVG, faceograma HOF em SVG, ortodontia e alinhadores, evoluções com ditado pela Web Speech API e galeria com comparador antes/depois. Receitas, atestados, encaminhamentos, contratos e termos têm prévia A4 e assinatura manuscrita registrada em Canvas. |
| CRM e indicações | Kanban de oportunidades, conversão em paciente, recuperação de orçamentos, contatos individuais pelo WhatsApp e ranking de indicações. |
| Financeiro | Fluxo de caixa por categoria, contas a receber, cobranças, baixa de pagamentos, produção e cálculo de comissões com CSV. |
| Estoque | Catálogo de insumos, saldos, lotes, validades, alertas de mínimo, entradas, saídas e exportação do histórico. |
| Configurações | Dados da clínica, meta de vendas, equipe, catálogo de procedimentos, importação e exportação de backup JSON e restauração da demonstração. |

## Destaques de engenharia

- O domínio e as ações do store usam TypeScript estrito, sem `any`. A importação valida os registros, e a migração preenche os campos ausentes em cópias de versões anteriores.
- SVG renderiza os gráficos, o odontograma e o faceograma sem bibliotecas de gráficos ou diagramas. A agenda verifica sobreposição por dentista e por cadeira antes de confirmar um horário.
- As permissões são aplicadas nas telas e nas ações de escrita do store. A sessão de demonstração do dentista limita o relatório de comissões ao profissional selecionado.
- A aprovação do orçamento grava o novo status e as parcelas na mesma operação. O valor líquido é dividido em centavos e o ajuste de arredondamento é distribuído entre as parcelas.
- O repasse estimado usa os procedimentos concluídos de planos aprovados, com desconto proporcional. As receitas pagas vinculadas são apresentadas separadamente, com rateio conforme o valor dos procedimentos.
- O CSS de impressão prepara documentos A4 e oculta a interface. Os CSVs usam ponto e vírgula, vírgula decimal, escape de campos e BOM UTF-8 para leitura no Excel.

## Perfis de acesso

| Perfil | Permissões |
| --- | --- |
| Administrador | Opera o CRM e o estoque, acessa todo o financeiro e as comissões, gerencia cadastros da clínica e controla os backups. |
| Dentista | Opera o prontuário, consulta oportunidades e orçamentos, acompanha a própria produção e registra saídas de insumos para uso clínico. Consulta as configurações. |
| Recepção | Opera a agenda e o CRM, atualiza cadastros de pacientes, anexa exames e imprime documentos. Acessa contas a receber, inadimplência e baixa de receitas. Gerencia insumos e consulta as configurações. |

## Estrutura do projeto

```text
src/
├── App.tsx
├── main.tsx
├── app.css
├── index.css
├── components/
│   ├── AgendaDialog.tsx
│   ├── AgendaView.tsx
│   ├── DashboardView.tsx
│   ├── Sidebar.tsx
│   ├── StatusSelect.tsx
│   ├── TopHeader.tsx
│   ├── operationsUI.tsx
│   ├── crm/
│   ├── financial/
│   ├── inventory/
│   ├── patients/
│   └── settings/
├── data/        # Demonstração, imagens e validação de backups
├── hooks/       # Store central e ações por perfil
├── types/       # Entidades e tipos do domínio odontológico
└── utils/       # Agenda, cálculos, formatação e exportação
```

## Como rodar localmente

Use Node.js 22.12 ou superior com npm. Substitua `URL_DO_REPOSITORIO` pela URL Git do projeto. Se já estiver na pasta do projeto, comece por `npm install`.

```sh
git clone "URL_DO_REPOSITORIO" nvx-dental-pro
cd nvx-dental-pro
npm install
npm run dev
```

O build verifica os tipos e gera os arquivos de produção em `dist/`.

```sh
npm run build
```

## Autor

[Marcus Vinícius Neves](https://github.com/mvneves-dev)
