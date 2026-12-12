# FinSight — Corrected document-led financial assessment

## What you enter
1. Company name.
2. Any financial PDF documents you have (multiple PDFs in one upload).

There are no manual financial amount fields and no loan questionnaire.

## Run
1. Extract this folder.
2. Open `index.html` in Chrome or Edge, preferably using VS Code Live Server.
3. Enter the company name.
4. Upload one or more PDF financial reports.
5. Review Overview, Reports & Analysis, and Tax & Loan Assessment.
6. Download the generated assessment text report.

Internet access is needed to load PDF.js, Tesseract.js and Google Fonts from their CDNs. PDF processing occurs in the browser; files are not sent to a FinSight server.

## What it does
- Accepts multiple PDF documents in one upload area.
- Attempts to classify each document (annual/interim report, income statement, balance sheet, cash-flow statement, bank statement, or tax return).
- Extracts labelled financial values from PDF text and attempts English OCR for scanned pages.
- Records the source PDF and page number for extracted figures.
- Calculates selected ratios when the required inputs are available: net/gross margins, ROA, current ratio, liabilities/assets and debt/equity where equity is reported.
- Produces an indicative financial-health indicator only when sufficient metrics are available.
- Shows evidence gaps and preliminary financing routes without asking for manual financial values.

## Important limitations
This is a front-end prototype, not a production-grade AI parser, accounting system, tax verifier, credit bureau connection, or loan approval engine. Extraction is heuristic and may fail on complex tables, multi-column PDFs, unusual formats, scanned documents, comparative columns, negative numbers, amounts stated in thousands/millions, or consolidated versus standalone accounts. Every extracted figure includes its source file and page for checking.

The app does not automatically search the internet for company reports. You upload the reports you want analysed. The company name labels the assessment; it is not used to fetch private financial information.

A corporate financial report cannot prove actual bank account transactions, FBR IRIS submission status, e-CIB, collateral, ownership, or loan purpose. Those remain unavailable unless the relevant supporting evidence is uploaded or an authorised integration is added. Scheme matches are potential routes only; no scheme limit, rate, or current eligibility rule is represented as verified live data.

The business size bands currently coded from the project brief are: Micro up to PKR 30m; Small above PKR 30m through PKR 400m; Medium above PKR 400m through PKR 2,000m; above that is outside these configured bands. Confirm the current SBP definition and effective date before relying on classification.

Do not use real customer financial records until privacy, security, retention, access controls, extraction accuracy, and legal/compliance requirements have been professionally reviewed.


## Updated company-name workflow
The company-name field is now located only on the **Reports & Analysis** page, directly above the PDF upload area. Enter the company name there, then upload one or more financial PDFs. The company name is used to label the assessment; it does not automatically retrieve company reports.


## Tax & Loan Assessment page update
The assessment page is now divided into two clearly separated sections:
1. **Tax Assessment** — tax return, filing evidence, bank transaction evidence, cash-flow evidence, and company identity checks.
2. **Loan Assessment** — a blank loan-purpose text area followed by loan readiness, potential financing routes, and information still needed.

The loan purpose is optional, is not used to alter the financial score, and is included in the downloadable assessment report when entered.
\n\n## Version 3 additions\n- Tax and Loan Assessment restored to a two-column layout.\n- Optional loan purpose, requested amount, business start date and women-owned status inputs.\n- Indicative SME category and loan-limit screening with cautious scheme prompts.\n- Tax-vs-bank-credit comparison when both figures are extracted.\n- Separate Bank Statement OCR tab for HBL, Meezan Bank, UBL and other PDFs, using the existing text/OCR fallback and basic balance arithmetic checks.\n\n## Important limitations\nThe bank module is a prototype. It does not deskew images, authenticate statements, detect tampering or reliably parse every bank-specific transaction table. Arithmetic checks are not proof of statement integrity. Tax extraction remains heuristic and does not reliably extract every FBR field or prove submission. Scheme availability, rates and eligibility must be confirmed against current SBP publications and participating banks.\n
## Version 4 additions
- Overview page: three colorful SVG charts (Revenue vs Profit bars, Cash Flow line, Assets vs Liabilities doughnut). They show clearly labelled illustrative figures until your PDFs contain the matching numbers, then switch to extracted data.
- Business size classification tiers (Micro / Small / Medium) and a financial-ratio table with formulas and purposes.
- Bank statement reader rewritten: PDF text is rebuilt into real lines by position (the old reader merged every line into one, so no transactions were ever found). Debit/credit is derived from balance movement; totals, opening/closing balance, and an opening + credits - debits = closing check are shown, with a transaction preview.
- Bank totals now feed the Tax vs. bank deposits comparison.
- Fixed broken year/period regexes and stopped bank statements being read as company revenue.
- `Sample_Bank_Statement.pdf` is fictional test data (35 transactions, 2 pages) for trying the Bank Statement OCR tab.

## Version 5 additions
- **Download colorful PDF report** button (Tax & Loan Assessment page): builds a styled A4 report with KPIs, the three charts, size tier, ratios, tax checks, bank summary, loan summary, loan schemes with their role, missing information and extracted evidence. A print window opens: choose Save as PDF and tick Background graphics for full colour. The plain-text report is still available.
- Every loan scheme now shows a short plain-language 'Role' line, on screen and in the PDF.
