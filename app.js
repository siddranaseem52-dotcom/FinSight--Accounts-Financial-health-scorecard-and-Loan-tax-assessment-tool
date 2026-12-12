/* FinSight: browser-only, document-led prototype. No financial values are manually entered. */
const $=id=>document.getElementById(id);
if(window.pdfjsLib)pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
const state={docs:[],records:[],values:{},checks:[],company:"",loanPurpose:""};
const moneyFmt=n=>{if(n==null||!Number.isFinite(n))return "Unavailable";const a=Math.abs(n);if(a>=1e12)return "PKR "+(n/1e12).toFixed(2)+"T";if(a>=1e9)return "PKR "+(n/1e9).toFixed(2)+"B";if(a>=1e6)return "PKR "+(n/1e6).toFixed(2)+"M";return "PKR "+Math.round(n).toLocaleString("en-US")};
function toast(s){const t=$("toast");t.textContent=s;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2800)}
function go(tab){document.querySelectorAll(".nav-btn").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));document.querySelectorAll(".page").forEach(p=>p.classList.toggle("active",p.id==="page-"+tab));$("page-title").textContent=({overview:"Business Financial Overview",documents:"Reports & Analysis",loans:"Tax & Loan Assessment",bank:"Bank Statement OCR"})[tab];window.scrollTo({top:0,behavior:"smooth"})}
document.querySelectorAll(".nav-btn").forEach(b=>b.onclick=()=>go(b.dataset.tab));document.querySelectorAll("[data-jump]").forEach(b=>b.onclick=()=>go(b.dataset.jump));
$("help").onclick=()=>$("help-modal").classList.add("show");$("close-help").onclick=$("close-help-2").onclick=()=>$("help-modal").classList.remove("show");
$("companyName").addEventListener("input",e=>{state.company=e.target.value.trim();renderAll()});
$("loanPurpose").addEventListener("input",e=>{state.loanPurpose=e.target.value.trim()});
$("requestedLoan").addEventListener("input",()=>renderAssessments());
$("businessStartDate").addEventListener("change",()=>renderAssessments());
$("womenOwned").addEventListener("change",()=>renderAssessments());
$("bankFiles").addEventListener("change",e=>processBankFiles([...e.target.files]));
const bdz=$("bank-dropzone");bdz.addEventListener("dragover",e=>{e.preventDefault();bdz.classList.add("drag")});bdz.addEventListener("dragleave",()=>bdz.classList.remove("drag"));bdz.addEventListener("drop",e=>{e.preventDefault();bdz.classList.remove("drag");processBankFiles([...e.dataTransfer.files])});

$("pdfFiles").addEventListener("change",e=>addFiles([...e.target.files]));const dz=$("dropzone");dz.addEventListener("dragover",e=>{e.preventDefault();dz.classList.add("drag")});dz.addEventListener("dragleave",()=>dz.classList.remove("drag"));dz.addEventListener("drop",e=>{e.preventDefault();dz.classList.remove("drag");addFiles([...e.dataTransfer.files])});
function cleanText(s){return s.replace(/\u00a0/g," ").replace(/[ \t]+/g," ").replace(/\s+/g," ").trim()}
function itemsToText(items){
 const it=items.filter(x=>x.str&&x.str.trim()!=="").map(x=>({s:x.str,x:x.transform[4],y:x.transform[5]}));
 it.sort((a,b)=>b.y-a.y||a.x-b.x);
 const lines=[];
 for(const t of it){const last=lines[lines.length-1];if(last&&Math.abs(last.y-t.y)<=3)last.items.push(t);else lines.push({y:t.y,items:[t]})}
 return lines.map(l=>l.items.sort((a,b)=>a.x-b.x).map(t=>t.s.trim()).join(" ")).join("\n");
}
function setProgress(label,pct){
 for(const pre of ["","bank-"]){const a=$(pre+"progress-label"),b=$(pre+"progress-percent"),c=$(pre+"progress-bar");if(a)a.textContent=label;if(b)b.textContent=pct+"%";if(c)c.style.width=pct+"%"}
}
async function readPdf(file,index,total){
 if(file.size>25*1024*1024)throw Error("File exceeds 25 MB.");
 if(!window.pdfjsLib)throw Error("PDF reader library did not load. Check your internet connection and refresh.");
 const pdf=await pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;let pages=[],all="";
 for(let p=1;p<=pdf.numPages;p++){const page=await pdf.getPage(p),tc=await page.getTextContent();let txt=itemsToText(tc.items);if(txt.trim().length<30&&window.Tesseract){try{const vp=page.getViewport({scale:2}),canvas=document.createElement("canvas");canvas.width=vp.width;canvas.height=vp.height;await page.render({canvasContext:canvas.getContext("2d"),viewport:vp}).promise;const r=await Tesseract.recognize(canvas,"eng");txt=r.data.text||txt}catch(e){}}pages.push(txt);all+="\n"+txt;setProgress(`Reading ${file.name} · page ${p} of ${pdf.numPages}`,Math.round(((index+(p/pdf.numPages))/total)*100))}
 return {name:file.name,pages:pages.length,text:all,pagesText:pages,type:classify(all,file.name),bytes:file.size};
}
function classify(t,n){const s=(n+" "+t.slice(0,7000)).toLowerCase();const bh=["opening balance","closing balance","total credits","total debits","withdrawal","iban","account title","account number","statement of account","bank statement","debit","credit"].filter(k=>s.includes(k)).length;if(bh>=4&&!/statement of financial position|statement of profit|statement of cash flows/.test(s))return "Bank statement";if(/wealth statement|\biris\b|income tax return|tax year|taxable income|fbr/.test(s))return "Tax return";if(/statement of cash flows|cash flows from operating|net cash generated from operating/.test(s))return "Cash-flow statement";if(/statement of financial position|balance sheet|total assets|total liabilities/.test(s))return "Balance sheet";if(/statement of profit or loss|income statement|revenue from contracts|gross profit/.test(s))return "Income statement";if(/bank statement|account number|opening balance|closing balance|total credits|total debits/.test(s))return "Bank statement";if(/annual report/.test(s))return "Annual report";if(/interim financial|quarterly report|six months ended|nine months ended/.test(s))return "Interim report";return "Financial report"}
async function addFiles(files){const pdfs=files.filter(f=>f.type==="application/pdf"||f.name.toLowerCase().endsWith(".pdf"));if(!pdfs.length)return toast("Please choose PDF files.");$("progress-wrap").hidden=false;let done=0;for(const f of pdfs){try{const d=await readPdf(f,done,pdfs.length);state.docs.push(d);done++;$("progress-label").textContent=`Analysed ${done} of ${pdfs.length} file(s)`}catch(e){toast(f.name+": "+e.message)}}$("progress-wrap").hidden=true;$("pdfFiles").value="";analyse();renderAll();toast(`${done} PDF(s) processed. Figures are evidence-based estimates.`)}
function extractAmount(text,labels){
 const normalized=cleanText(text);
 for(const label of labels){
  const re=new RegExp("(?:^|[^a-z])(?:"+label+")[^\\d]{0,90}((?:\\(?\\s*-?\\s*)?(?:PKR|Rs\\.?|Rupees)?\\s*[\\d,]+(?:\\.\\d+)?\\)?)","i");
  const m=normalized.match(re);
  if(m){let raw=m[1].replace(/,/g,"").replace(/PKR|Rs\.?|Rupees/ig,"").replace(/[()\s]/g,"");let n=Number(raw);if(Number.isFinite(n)&&n>0&&n<1e15)return n}
 }
 return null;
}
function extractYear(t){let m=t.match(/(?:year ended|year ending|for the year ended|financial year|tax year|year ended on)[^\d]{0,25}(20\d{2})/i)||t.match(/(20\d{2})\s+(?:annual report|financial statements)/i);return m?m[1]:null}
function extractPeriod(t){let m=t.match(/(?:year|period|three months|six months|nine months|quarter)[^\n]{0,55}?(?:ended|ending)\s+(\d{1,2}\s+[A-Za-z]+,?\s+20\d{2})/i)||t.match(/(31\s+December\s+20\d{2})/i);return m?m[1]:extractYear(t)||"Not identified"}
function analyse(){
 const all=state.docs.map(d=>d.text).join("\n"),records=[];
 const defs=[
 ["Revenue",["revenue from contracts with customers","total revenue","net revenue","sales revenue","total sales","turnover"],"income"],
 ["Gross profit",["gross profit"],"income"],["Operating profit",["operating profit","profit from operations"],"income"],
 ["Profit before tax",["profit before taxation","profit before tax"],"income"],["Net profit",["profit for the year","profit after taxation","profit after tax","net profit"],"income"],
 ["Total assets",["total assets"],"balance"],["Current assets",["total current assets"],"balance"],["Total liabilities",["total liabilities"],"balance"],
 ["Current liabilities",["total current liabilities"],"balance"],["Total equity",["total equity","total shareholders equity","equity attributable to owners"],"balance"],
 ["Cash and cash equivalents",["cash and cash equivalents at end","cash and cash equivalents","cash equivalents"],"balance"],
 ["Operating cash flow",["net cash generated from operating activities","net cash from operating activities","cash generated from operations"],"cash"],
 ["Investing cash flow",["net cash used in investing activities","net cash from investing activities"],"cash"],
 ["Financing cash flow",["net cash used in financing activities","net cash from financing activities"],"cash"],
 ["Finance costs",["finance costs","finance expense"],"income"],["Current deposits / credits",["total credits","total deposits","credit turnover"],"bank"],
 ["Current withdrawals / debits",["total debits","total withdrawals","debit turnover"],"bank"],["Closing bank balance",["closing balance","ending balance"],"bank"]
 ];
 for(const def of defs){let candidates=[];for(const d of state.docs){if((d.type==="Bank statement")!==(def[2]==="bank"))continue;const val=extractAmount(d.text,def[1].map(escapeRe));if(val!==null)candidates.push({value:val,doc:d.name,type:d.type,period:extractPeriod(d.text),year:extractYear(d.text),page:findPage(d,def[1])})}if(candidates.length){candidates.sort((a,b)=>(Number(b.year)||0)-(Number(a.year)||0));records.push({label:def[0],value:candidates[0].value,source:candidates[0].doc,period:candidates[0].period,page:candidates[0].page,kind:def[2],alternates:candidates.slice(1)})}}
 if(state.bankAgg){const addB=(l,x)=>{if(x>0&&!records.some(r=>r.label===l))records.push({label:l,value:x,source:state.bankAgg.source,period:state.bankAgg.period,page:"—",kind:"bank",alternates:[]})};addB("Current deposits / credits",state.bankAgg.credits);addB("Current withdrawals / debits",state.bankAgg.debits);addB("Closing bank balance",state.bankAgg.closing)}
 state.records=records;state.values=Object.fromEntries(records.map(r=>[r.label,r.value]));state.company= $("companyName").value.trim();state.taxSubmitted=state.docs.some(d=>/acknowledg(?:e)?ment number|return submitted successfully|submission confirmation|submitted on/i.test(d.text));state.taxDraft=state.docs.some(d=>/draft copy|save as draft|unsubmitted return/i.test(d.text));state.hasTax=state.docs.some(d=>d.type==="Tax return");state.hasBank=state.docs.some(d=>d.type==="Bank statement");state.hasCash=state.docs.some(d=>d.type==="Cash-flow statement");renderAll();
}
function escapeRe(s){return s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")}
function findPage(d,labels){for(let i=0;i<d.pagesText.length;i++)if(labels.some(l=>new RegExp(l,"i").test(d.pagesText[i])))return i+1;return "—"}
function ratio(a,b){return a!=null&&b!=null&&b!==0?a/b:null}
function calc(){
 const v=state.values,rev=v["Revenue"],net=v["Net profit"],gp=v["Gross profit"],assets=v["Total assets"],liab=v["Total liabilities"],ca=v["Current assets"],cl=v["Current liabilities"],eq=v["Total equity"],cfo=v["Operating cash flow"],fin=v["Finance costs"];
 const vals={revenue:rev,netMargin:ratio(net,rev),grossMargin:ratio(gp,rev),roa:ratio(net,assets),current:ratio(ca,cl),debtEquity:ratio(liab,eq),liabilitiesAssets:ratio(liab,assets),cashflow:cfo,interest:ratio(v["Operating profit"],fin)};
 let score=0,weight=0;function add(x,w){if(x!=null&&Number.isFinite(x)){score+=Math.max(0,Math.min(100,x))*w;weight+=w}}
 if(vals.netMargin!=null)add(vals.netMargin>0?Math.min(100,55+vals.netMargin*300):0,2);
 if(vals.current!=null)add(Math.min(100,vals.current/2*100),1.5);
 if(vals.liabilitiesAssets!=null)add(Math.max(0,100-vals.liabilitiesAssets*100),1.5);
 if(cfo!=null)add(cfo>0?85:10,1.5);
 if(vals.roa!=null)add(vals.roa>0?Math.min(100,50+vals.roa*250):0,1);
 if(rev!=null)add(75,0.5);
 const scoreVal=weight>=3?Math.round(score/weight):null;
 const size=rev==null?"Unavailable":rev<=30000000?"Micro":rev<=400000000?"Small":rev<=2000000000?"Medium":"Above medium threshold";
 return {...vals,score:scoreVal,size,rev,net,assets,liab,eq,ca,cl,cfo,fin};
}
function renderAll(){renderFiles();renderEvidence();renderOverview();renderAssessments();renderCharts()}
function renderFiles(){$("doc-count").textContent=state.docs.length;$("doc-count-note").textContent=state.docs.length?state.docs.reduce((s,d)=>s+d.pages,0)+" total pages read":"Upload financial PDFs";$("file-list").innerHTML=state.docs.length?state.docs.map(d=>`<div class="file-row"><div class="pdf-icon">PDF</div><div class="file-info"><b>${esc(d.name)}</b><small>${esc(d.type)} · ${d.pages} page(s) · ${(d.bytes/1024/1024).toFixed(1)} MB</small></div><span class="file-status">Analysed</span></div>`).join(""):'<div class="empty-files">No reports added yet.</div>'}
function renderEvidence(){if(!state.records.length){$("evidence-table").innerHTML='<tr><td colspan="4" class="empty-cell">No labelled financial figures confidently extracted yet.</td></tr>';return}$("evidence-table").innerHTML=state.records.map(r=>`<tr><td><strong>${esc(r.label)}</strong></td><td>${moneyFmt(r.value)}</td><td>${esc(r.period)}</td><td><span class="source-chip">${esc(r.source)} · p.${r.page}</span></td></tr>`).join("")}
function renderOverview(){const c=calc();$("health-score").innerHTML=c.score==null?'—<small>/100</small>':`${c.score}<small>/100</small>`;$("health-note").textContent=c.score==null?"Insufficient evidence for a score":c.score>=75?"Stronger reported indicators":c.score>=50?"Mixed financial indicators":"Financial pressure indicators";$("health-bar").style.width=(c.score||0)+"%";$("revenue-value").textContent=moneyFmt(c.rev);const r=state.records.find(x=>x.label==="Revenue");$("revenue-period").textContent=r?r.period:"Not extracted";$("business-size").textContent=c.size;$("overall-state").textContent=state.docs.length?`${state.docs.length} report(s) analysed`:"Waiting for reports";
 const items=[["Net profit margin",pct(c.netMargin)],["Gross profit margin",pct(c.grossMargin)],["Return on assets",pct(c.roa)],["Current ratio",c.current==null?"Unavailable":c.current.toFixed(2)+"×"],["Liabilities / assets",pct(c.liabilitiesAssets)],["Operating cash flow",moneyFmt(c.cashflow)]];
 $("indicator-list").innerHTML=items.map(([a,b])=>`<div class="indicator"><b>${a}</b><span>${b}</span></div>`).join("")}
function pct(x){return x==null?"Unavailable":(x*100).toFixed(1)+"%"}
function renderAssessments(){const c=calc(),tax=[];tax.push(["Tax return document",state.hasTax?"Tax return detected":"No FBR/IRIS return identified",state.hasTax]);tax.push(["Filing submission evidence",state.taxSubmitted?"Submission evidence detected":state.taxDraft?"Draft wording detected":"Cannot verify from uploaded documents",state.taxSubmitted]);tax.push(["Bank transaction evidence",state.hasBank?"Bank statement detected":"No bank statement identified",state.hasBank]);tax.push(["Cash-flow evidence",state.hasCash||c.cfo!=null?"Cash-flow information extracted":"No operating cash-flow figure extracted",state.hasCash||c.cfo!=null]);tax.push(["Company identity",state.company?"Company name entered":"Company name not entered",!!state.company]);
 $("tax-checks").innerHTML=tax.map(([a,b,ok])=>`<div class="check-item"><span class="check-mark ${ok?"":"warn"}">${ok?"✓":"!"}</span><div><b>${a}</b><small>${b}</small></div></div>`).join("");
 const available=[c.rev,c.net,c.assets,c.liab,c.cfo].filter(x=>x!=null).length;
 const requested=Number($("requestedLoan").value)||null, start=$("businessStartDate").value;
 const age=start?((Date.now()-new Date(start+"T00:00:00").getTime())/(365.25*86400000)):null, startup=age!=null&&age>=0&&age<=5;
 $("loan-summary").innerHTML=`<div><div class="loan-big">${c.score==null?"Not rated":c.score+" / 100"} <small>document-based financial indicator</small></div><div class="loan-line"><span>Business size</span><b>${c.size}</b></div><div class="loan-line"><span>Start-up status</span><b>${age==null?"Cannot determine":startup?"Up to 5 years":"Over 5 years"}</b></div><div class="loan-line"><span>Requested financing</span><b>${requested?moneyFmt(requested):"Not supplied"}</b></div><div class="loan-line"><span>Operating cash flow</span><b>${moneyFmt(c.cfo)}</b></div><div class="loan-line"><span>Liabilities / assets</span><b>${pct(c.liabilitiesAssets)}</b></div><div class="loan-line"><span>Financial fields extracted</span><b>${available} / 5</b></div></div>`;
 const bankCredits=state.records.find(r=>r.label==="Current deposits / credits"), taxSales=state.records.find(r=>r.label==="Revenue");
 if(taxSales&&bankCredits){const delta=bankCredits.value-taxSales.value,dp=taxSales.value?Math.abs(delta)/taxSales.value*100:0;$("tax-reconcile").innerHTML=`<b>Tax vs. bank deposits</b><small>Declared sales: ${moneyFmt(taxSales.value)} · Bank credits: ${moneyFmt(bankCredits.value)} · Difference: ${moneyFmt(delta)} (${dp.toFixed(1)}%). Credits can include transfers, loans and non-sales receipts; review, do not treat as proof of wrongdoing.</small>`}
 else $("tax-reconcile").innerHTML='<b>Tax vs. bank deposits</b><small>Cannot determine: reliable declared sales and bank credits were not both extracted.</small>';
 const missing=[];if(!state.hasTax)missing.push(["Latest FBR IRIS return","Latest return not supplied; needed to review declared sales and tax information."]);if(!state.hasBank)missing.push(["Bank statement","Required to assess actual account inflows, outflows, balances and bounced items."]);if(c.rev==null)missing.push(["Annual turnover","No reliable revenue figure was extracted."]);if(c.cfo==null)missing.push(["Operating cash-flow figure","Required for cash generation analysis."]);missing.push(["e-CIB / credit history","Cannot be obtained from ordinary company financial reports; requires authorised credit-bureau evidence."]);missing.push(["Ownership, collateral and loan purpose","Not reliably inferable from financial statements; lender will request borrower details."]);
 $("missing-list").innerHTML=missing.map(([a,b])=>`<div class="missing-item"><span class="check-mark warn">!</span><div><b>${a}</b><small>${b}</small></div></div>`).join("");
 const schemes=[];
 const req=Number($("requestedLoan").value)||null, women=$("womenOwned").value;
 const sizeKnown=c.size!=="Unavailable"&&c.size!=="Above medium threshold";
 if(!sizeKnown)schemes.push(["SME category","Cannot determine: reliable annual turnover was not extracted."]);
 else schemes.push(["SBP SME category",`${c.size} enterprise based on extracted turnover${startup?"; start-up (up to 5 years old)":age==null?"; start-up status cannot be determined":""}.`]);
 if(req){const cap=c.size==="Medium"?500000000:(c.size==="Small"||c.size==="Micro"?100000000:null);
  schemes.push(["Per-party exposure ceiling",cap?`${req<=cap?"Requested amount is within":"Requested amount exceeds"} the cited ${moneyFmt(cap)} ceiling for this category. Bank exposure aggregation and credit rules still apply.`:"Cannot determine without a supported SME category."]);
  schemes.push(["Clean / cash-flow-based facility",req<=50000000?"Requested amount is at or below PKR 50M clean-exposure ceiling; bank cash-flow and credit assessment remains essential.":"Requested amount exceeds PKR 50M clean-exposure ceiling; other secured structures may be considered."]);
  schemes.push(["SAAF / I-SAAF","May be relevant if eligible and currently offered by a participating bank. Published SBP scheme material lists a PKR 10M ceiling for new-to-bank SME borrowers; confirm current status and terms."]);
 }else schemes.push(["Requested loan amount","Cannot determine loan-limit matching until an amount is entered."]);
 if(women==="yes")schemes.push(["Women Entrepreneurs scheme","May be relevant: published SBP scheme material has cited financing up to PKR 5M and markup up to 5%; verify current availability and eligibility."]);
 else if(women==="")schemes.push(["Women Entrepreneurs scheme","Cannot determine: ownership information was not supplied."]);
 if(c.rev!=null&&c.rev>0)schemes.push(["Working-capital financing","May be relevant because revenue was extracted; funding need and repayment capacity require bank assessment."]);
 if(c.cfo!=null&&c.cfo>0)schemes.push(["Cash-flow-based financing","May be relevant because reported operating cash flow is positive; bank statement validation and credit checks remain necessary."]);
 schemes.push(["Renewable energy financing","May be relevant only if the loan purpose is a qualifying renewable-energy project; project category, capacity and current scheme rules need verification."]);
 schemes.push(["Small & Rural Credit Guarantee","Cannot determine from these reports alone; enterprise criteria, geography, borrower history and participating-bank availability need verification."]);
 $("scheme-results").innerHTML=schemes.map(([a,b])=>`<div class="scheme-item"><span class="check-mark">✦</span><div><b>${a}</b><small>${b}</small><small class="role"><strong>Role:</strong> ${schemeRole(a)}</small></div><span class="scheme-state">${b.startsWith("Cannot determine")?"Cannot determine":"May be relevant"}</span></div>`).join("");$("download-report").disabled=$("download-text").disabled=!state.docs.length}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
$("download-text").onclick=()=>{const c=calc(),lines=[`FinSight Assessment Report`,`Company: ${state.company||"Not supplied"}`,`Loan purpose: ${state.loanPurpose||"Not supplied"}`,
`Requested loan amount: ${$("requestedLoan").value?moneyFmt(Number($("requestedLoan").value)):"Not supplied"}`,
`Business start date: ${$("businessStartDate").value||"Not supplied"}`,
`Women-owned business: ${$("womenOwned").value||"Not supplied"}`,`Generated: ${new Date().toLocaleString()}`,`Documents: ${state.docs.map(d=>d.name+" ("+d.type+")").join("; ")}`,`Financial health indicator: ${c.score==null?"Insufficient evidence":c.score+"/100"}`,`Business size: ${c.size}`,`Revenue: ${moneyFmt(c.rev)}`,`Net profit: ${moneyFmt(c.net)}`,`Total assets: ${moneyFmt(c.assets)}`,`Total liabilities: ${moneyFmt(c.liab)}`,`Operating cash flow: ${moneyFmt(c.cfo)}`,``,`Extracted evidence:`,...state.records.map(r=>`${r.label}: ${moneyFmt(r.value)} | ${r.source}, page ${r.page}, period ${r.period}`),``,`Limitations: This is an automated preliminary analysis. It does not verify FBR filing, e-CIB, collateral, actual loan eligibility or lender approval. Extracted figures should be checked against source PDFs.`];const blob=new Blob([lines.join("\n")],{type:"text/plain"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="FinSight_Assessment.txt";a.click();URL.revokeObjectURL(a.href)};
$("reset").onclick=()=>{state.docs=[];state.records=[];state.values={};$("companyName").value="";state.company="";$("loanPurpose").value="";state.loanPurpose="";$("requestedLoan").value="";$("businessStartDate").value="";$("womenOwned").value="";bankState.docs=[];state.bankAgg=null;renderAll();renderBank();$("progress-wrap").hidden=true;toast("Workspace cleared.")};
function init(){renderAll()}
init();


/* ================= Bank statement engine (v4) ================= */
const bankState={docs:[]};
const BANK_DATE_SRC="(\\d{1,2}[\\/.\\-]\\d{1,2}[\\/.\\-]\\d{2,4}|\\d{4}-\\d{2}-\\d{2}|(?<!\\d)\\d{1,2}[\\s\\-\\/](?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\\s\\-\\/,]*\\d{2,4})";
const BANK_LINE_DATE=new RegExp("^\\s*"+BANK_DATE_SRC+"(?!\\d)","i");
const bankMoney=n=>n==null||!Number.isFinite(n)?"—":"PKR "+n.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
function detectBank(t,n){const s=(t+" "+n).toLowerCase();
 const map=[[/\bhbl\b|habib bank/,"HBL"],[/meezan/,"Meezan Bank"],[/\bubl\b|united bank/,"UBL"],[/allied bank|\babl\b/,"Allied Bank"],[/\bmcb\b|muslim commercial/,"MCB Bank"],[/bank alfalah/,"Bank Alfalah"],[/faysal/,"Faysal Bank"],[/askari/,"Askari Bank"],[/standard chartered/,"Standard Chartered"],[/national bank of pakistan|\bnbp\b/,"NBP"],[/habib metropolitan/,"Habib Metropolitan"],[/bank islami/,"BankIslami"],[/soneri/,"Soneri Bank"],[/js bank/,"JS Bank"],[/dubai islamic/,"Dubai Islamic Bank"]];
 for(const [re,name] of map)if(re.test(s))return name;return "Other / unidentified bank"}
function parseMoneyTokens(s){const out=[],re=/(\(?-?\d[\d,]*\.\d{2}\)?)(\s*(?:CR|DR)\b)?/gi;let m;
 while((m=re.exec(s))){const raw=m[1],neg=/^\(|^-|\)$/.test(raw)||/dr/i.test(m[2]||""),n=Number(raw.replace(/[(),\-\s]/g,""));if(Number.isFinite(n))out.push(neg?-n:n)}
 return out}
function parseBankRows(text){
 const lines=text.split(/\r?\n/).map(cleanText).filter(Boolean);
 const stripDates=s=>s.replace(new RegExp(BANK_DATE_SRC,"gi")," ");
 const raw=[];let cur=null,extra=0;
 for(const line of lines){
  const dm=line.match(BANK_LINE_DATE);
  if(dm){if(cur)raw.push(cur);cur={date:dm[1],text:line};extra=0;continue}
  if(cur){const have=parseMoneyTokens(stripDates(cur.text)).length;
   if(have<2&&extra<3&&!/^(page|statement|account|opening|closing|total|branch)/i.test(line)){cur.text+=" "+line;extra++}}
 }
 if(cur)raw.push(cur);
 const rows=[];
 for(const r of raw){
  const body=stripDates(r.text),tok=parseMoneyTokens(body);if(tok.length<2)continue;
  const balance=tok[tok.length-1],cands=tok.slice(Math.max(0,tok.length-3),tok.length-1).map(Math.abs);
  const desc=body.replace(/(\(?-?\d[\d,]*\.\d{2}\)?)(\s*(?:CR|DR)\b)?/gi,"").replace(/\s+/g," ").trim().slice(0,80);
  rows.push({date:r.date,desc,balance,cands,amount:0,dir:"?"});
 }
 const stated=labels=>extractAmount(text,labels.map(escapeRe));
 let opening=stated(["opening balance","balance brought forward","previous balance","balance b/f"]);
 const startOpening=opening;
 let prev=opening,checks=0,exceptions=0,credits=0,debits=0,nc=0,nd=0;
 for(const r of rows){
  const firstNonZero=r.cands.find(x=>x>0);
  if(prev!=null){
   const delta=Math.round((r.balance-prev)*100)/100,mag=Math.abs(delta),match=r.cands.find(x=>Math.abs(x-mag)<=1.5);
   checks++;if(match===undefined)exceptions++;
   r.amount=match!==undefined?match:(firstNonZero||0);
   r.dir=delta>0.005?"CR":delta<-0.005?"DR":"—";
   r.ok=match!==undefined;
  }else{
   r.amount=firstNonZero||0;
   const d=r.desc.toLowerCase();
   r.dir=/\b(cr|credit|deposit|received|receipt|inward|salary|sales)\b/.test(d)?"CR":/\b(dr|debit|withdraw|atm|paid|payment|outward|charges|fee)\b/.test(d)?"DR":"?";
  }
  if(r.dir==="CR"){credits+=r.amount;nc++}else if(r.dir==="DR"){debits+=r.amount;nd++}
  prev=r.balance;
 }
 if(opening==null&&rows.length&&rows[0].dir!=="?")opening=rows[0].dir==="CR"?rows[0].balance-rows[0].amount:rows[0].balance+rows[0].amount;
 const closing=rows.length?rows[rows.length-1].balance:stated(["closing balance","ending balance"]);
 const reconciles=opening!=null&&rows.length?Math.abs(opening+credits-debits-closing)<=Math.max(1.5,rows.length*0.01):null;
 return {rows,checks,exceptions,opening,openingStated:startOpening!=null,closing,credits,debits,nc,nd,reconciles,
  statedCredits:stated(["total credits","total deposits"]),statedDebits:stated(["total debits","total withdrawals"]),
  firstDate:rows.length?rows[0].date:null,lastDate:rows.length?rows[rows.length-1].date:null};
}
function refreshBankAgg(){
 const d=bankState.docs.filter(x=>x.rows.length);
 if(!d.length){state.bankAgg=null;return}
 const credits=d.reduce((s,x)=>s+x.credits,0),debits=d.reduce((s,x)=>s+x.debits,0),last=d[d.length-1];
 state.bankAgg={credits,debits,closing:last.closing,source:last.name,period:(last.firstDate&&last.lastDate)?last.firstDate+" – "+last.lastDate:"Not identified"};
}
function renderBank(){
 $("bank-results").innerHTML=bankState.docs.length?bankState.docs.map(d=>{
  const okChecks=d.checks-d.exceptions,pass=d.checks?Math.round(okChecks/d.checks*100):null;
  const recon=d.reconciles==null?"Not enough data":d.reconciles?"✓ Balanced":"✗ Does not balance";
  const statedLine=(d.statedCredits!=null||d.statedDebits!=null)?`<div class="bank-line">Statement-printed totals — Credits: <b>${bankMoney(d.statedCredits)}</b> (computed ${bankMoney(d.credits)}) · Debits: <b>${bankMoney(d.statedDebits)}</b> (computed ${bankMoney(d.debits)})</div>`:"";
  const preview=d.rows.slice(0,12).map(r=>`<tr class="${r.ok===false?"row-warn":""}"><td>${esc(r.date)}</td><td>${esc(r.desc)}</td><td class="num">${r.dir==="DR"?bankMoney(r.amount).replace("PKR ",""):""}</td><td class="num">${r.dir==="CR"?bankMoney(r.amount).replace("PKR ",""):""}</td><td class="num">${bankMoney(r.balance).replace("PKR ","")}</td></tr>`).join("");
  const body=d.rows.length?`
   <div class="bank-stats">
    <span><b>${d.rows.length}</b><small>Transactions read</small></span>
    <span><b class="cr">${bankMoney(d.credits)}</b><small>Total credits (${d.nc})</small></span>
    <span><b class="dr">${bankMoney(d.debits)}</b><small>Total debits (${d.nd})</small></span>
    <span><b>${bankMoney(d.closing)}</b><small>Closing balance</small></span>
   </div>
   <div class="bank-stats">
    <span><b>${bankMoney(d.opening)}</b><small>Opening balance${d.openingStated?"":" (derived)"}</small></span>
    <span><b>${d.pages}</b><small>Pages</small></span>
    <span><b>${pass==null?"—":pass+"%"}</b><small>Balance checks passed (${okChecks}/${d.checks})</small></span>
    <span><b>${recon}</b><small>Opening + credits − debits = closing</small></span>
   </div>${statedLine}
   <div class="table-wrap bank-table"><table><thead><tr><th>Date</th><th>Description</th><th class="num">Debit</th><th class="num">Credit</th><th class="num">Balance</th></tr></thead><tbody>${preview}</tbody></table></div>
   <small class="bank-caveat">${d.rows.length>12?`Showing first 12 of ${d.rows.length} transactions. `:""}${d.exceptions?`${d.exceptions} row(s) highlighted: the balance movement did not match the printed amount — check these against the original statement.`:"Every row's balance movement matched its printed amount."} Arithmetic checks are not proof of authenticity.</small>`
   :`<div class="bank-empty"><b>No transaction rows could be read from this PDF.</b><small>Each transaction line needs a date at its start and at least an amount and a running balance. If this is a scanned statement, OCR quality may be too low. Text the reader saw (first part):</small><pre>${esc(d.sample||"(no text found)")}</pre></div>`;
  return `<div class="bank-result"><div class="bank-result-head"><b>${esc(d.bank)} · ${esc(d.name)}</b><span class="file-status ${d.rows.length?"":"bad"}">${d.rows.length?"Processed":"Needs review"}</span></div>${body}</div>`}).join(""):'<div class="empty-state">No bank statements analysed yet.</div>';
}
async function processBankFiles(files){
 const pdfs=files.filter(f=>f.type==="application/pdf"||f.name.toLowerCase().endsWith(".pdf"));
 if(!pdfs.length)return toast("Please choose PDF bank statements.");
 $("bank-progress-wrap").hidden=false;let done=0;
 for(const f of pdfs){
  try{const d=await readPdf(f,done,pdfs.length),p=parseBankRows(d.text);d.type="Bank statement";state.docs.push(d);
   bankState.docs.push({name:d.name,bank:detectBank(d.text,f.name),pages:d.pages,sample:d.text.slice(0,800),...p});done++}
  catch(e){toast(f.name+": "+e.message)}
 }
 $("bank-progress-wrap").hidden=true;
 refreshBankAgg();analyse();renderBank();
 $("bankFiles").value="";toast(`${done} bank statement PDF(s) processed. Verify results against original statements.`);
}

/* ================= Charts, size band and ratio table (v4) ================= */
function niceAxis(min,max,ticks){
 min=Math.min(0,min);max=Math.max(0,max);if(max===min)max=min+1;
 const raw=(max-min)/(ticks||4),mag=Math.pow(10,Math.floor(Math.log10(raw))),n=raw/mag,step=(n<=1?1:n<=2?2:n<=2.5?2.5:n<=5?5:10)*mag;
 return {min:Math.floor(min/step+1e-9)*step,max:Math.ceil(max/step-1e-9)*step,step};
}
function fmtM(x){const a=Math.abs(x);if(a>=1000)return (x/1000).toFixed(a%1000===0?0:1)+"B";return (Math.round(x*10)/10)+"M"}
function chartBars(items,colors){
 const W=520,H=270,L=54,R=14,T=22,B=44,vals=items.map(i=>i[1]).filter(x=>x!=null);
 const ax=niceAxis(vals.length?Math.min(...vals):0,vals.length?Math.max(...vals):1,4),pw=W-L-R,ph=H-T-B;
 const y=v=>T+ph-(v-ax.min)/(ax.max-ax.min)*ph,slot=pw/items.length,bw=Math.min(62,slot*.58);
 let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Bar chart" class="chart-svg"><defs>${colors.map((c,i)=>`<linearGradient id="bg${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient>`).join("")}</defs>`;
 for(let t=ax.min;t<=ax.max+ax.step/2;t+=ax.step){s+=`<line x1="${L}" x2="${W-R}" y1="${y(t)}" y2="${y(t)}" stroke="${Math.abs(t)<1e-9?"#c9cde0":"#eceef7"}"/><text x="${L-8}" y="${y(t)+4}" text-anchor="end" class="ax">${fmtM(t)}</text>`}
 items.forEach(([lab,v],i)=>{const cx=L+slot*i+slot/2,x=cx-bw/2;
  if(v==null){s+=`<text x="${cx}" y="${y(0)-8}" text-anchor="middle" class="na">n/a</text>`}
  else{const y0=y(0),y1=y(v),top=Math.min(y0,y1),h=Math.max(2,Math.abs(y0-y1));
   s+=`<g><title>${esc(lab)}: PKR ${Math.round(v*10)/10}M</title><rect x="${x}" y="${top}" width="${bw}" height="${h}" rx="7" fill="url(#bg${i%colors.length})"/><text x="${cx}" y="${top-7}" text-anchor="middle" class="val">${fmtM(v)}</text></g>`}
  s+=`<text x="${cx}" y="${H-18}" text-anchor="middle" class="ax lab">${esc(lab)}</text>`});
 return s+"</svg>";
}
function chartLine(labels,vals,color){
 const W=520,H=270,L=54,R=22,T=22,B=40,ax=niceAxis(Math.min(...vals),Math.max(...vals),4),pw=W-L-R,ph=H-T-B;
 const y=v=>T+ph-(v-ax.min)/(ax.max-ax.min)*ph,x=i=>L+pw*(vals.length===1?.5:i/(vals.length-1));
 const pts=vals.map((v,i)=>[x(i),y(v)]),path=pts.map((p,i)=>(i?"L":"M")+p[0].toFixed(1)+" "+p[1].toFixed(1)).join(" ");
 let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Line chart" class="chart-svg"><defs><linearGradient id="lnA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".30"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient><linearGradient id="lnS" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#19bda9"/><stop offset="1" stop-color="${color}"/></linearGradient></defs>`;
 for(let t=ax.min;t<=ax.max+ax.step/2;t+=ax.step)s+=`<line x1="${L}" x2="${W-R}" y1="${y(t)}" y2="${y(t)}" stroke="${Math.abs(t)<1e-9?"#c9cde0":"#eceef7"}"/><text x="${L-8}" y="${y(t)+4}" text-anchor="end" class="ax">${fmtM(t)}</text>`;
 s+=`<path d="${path} L${pts[pts.length-1][0]} ${y(Math.max(0,ax.min))} L${pts[0][0]} ${y(Math.max(0,ax.min))} Z" fill="url(#lnA)"/><path d="${path}" fill="none" stroke="url(#lnS)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`;
 pts.forEach((p,i)=>{s+=`<g><title>${esc(labels[i])}: PKR ${Math.round(vals[i]*10)/10}M</title><circle cx="${p[0]}" cy="${p[1]}" r="6" fill="#fff" stroke="${vals[i]<0?"#ef5da8":color}" stroke-width="3"/><text x="${p[0]}" y="${p[1]-13}" text-anchor="middle" class="val">${fmtM(vals[i])}</text></g><text x="${p[0]}" y="${H-14}" text-anchor="middle" class="ax lab">${esc(labels[i])}</text>`});
 return s+"</svg>";
}
function chartDonut(segs,centerTop,centerSub){
 const total=segs.reduce((a,b)=>a+b.v,0),r=68,C=2*Math.PI*r;let off=0;
 let s=`<svg viewBox="0 0 200 200" role="img" aria-label="Doughnut chart" class="donut-svg"><circle cx="100" cy="100" r="${r}" fill="none" stroke="#eef0f8" stroke-width="30"/>`;
 segs.forEach(g=>{const len=g.v/total*C;s+=`<circle cx="100" cy="100" r="${r}" fill="none" stroke="${g.c}" stroke-width="30" stroke-dasharray="${Math.max(0,len-2).toFixed(2)} ${(C-Math.max(0,len-2)).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 100 100)"><title>${esc(g.l)}: ${(g.v/total*100).toFixed(1)}%</title></circle>`;off+=len});
 return s+`<text x="100" y="97" text-anchor="middle" class="dc-top">${esc(centerTop)}</text><text x="100" y="115" text-anchor="middle" class="dc-sub">${esc(centerSub)}</text></svg>`;
}
function renderCharts(){
 if(!$("chart-bar"))return;
 const v=state.values,M=x=>x==null?null:x/1e6;
 const realBars=["Revenue","Gross profit","Operating profit","Net profit"].some(k=>v[k]!=null);
 const barItems=realBars?[["Revenue",M(v["Revenue"])],["Gross profit",M(v["Gross profit"])],["Operating profit",M(v["Operating profit"])],["Net profit",M(v["Net profit"])]]:[["Revenue",110],["Gross profit",42],["Operating profit",24],["Net profit",16]];
 $("chart-bar").innerHTML=chartBars(barItems,[["#8b7bff","#5b49e6"],["#35d6c1","#14a896"],["#ffc15e","#f29a1f"],["#ff7fbd","#e0489a"]]);
 $("chart-bar-badge").textContent=realBars?"From your documents":"Illustrative";$("chart-bar-badge").className="chart-badge "+(realBars?"live":"");
 $("chart-bar-sub").textContent=realBars?"Figures extracted from the uploaded reports, in PKR millions.":"Illustrative figures in PKR millions, not actual company data.";
 const cfK=[["Operating",v["Operating cash flow"]],["Investing",v["Investing cash flow"]],["Financing",v["Financing cash flow"]]],realCF=cfK.some(k=>k[1]!=null);
 if(realCF){$("chart-line").innerHTML=chartBars(cfK.map(k=>[k[0],M(k[1])]),[["#35d6c1","#14a896"],["#8b7bff","#5b49e6"],["#ffc15e","#f29a1f"]]);
  $("chart-line-sub").textContent="Cash flow by activity from the uploaded reports (PKR millions). Check direction of investing/financing flows in the source PDF.";}
 else{$("chart-line").innerHTML=chartLine(["Q1","Q2","Q3","Q4"],[3.2,5.4,4.6,8.8],"#705cf6");$("chart-line-sub").textContent="Illustrative quarterly operating cash flow in PKR millions.";}
 $("chart-line-badge").textContent=realCF?"From your documents":"Illustrative";$("chart-line-badge").className="chart-badge "+(realCF?"live":"");
 const A=v["Total assets"],Lb=v["Total liabilities"];let Eq=v["Total equity"];if(Eq==null&&A!=null&&Lb!=null&&A>=Lb)Eq=A-Lb;
 const realD=Lb!=null&&(Eq!=null||A!=null);let segs,top,sub;
 if(realD){const e=Eq!=null?Eq:A-Lb,tot=A!=null?A:Lb+e;segs=[{l:"Liabilities",v:Lb,c:"#ef5da8"},{l:"Equity",v:Math.max(0,e),c:"#19bda9"}];top=moneyFmt(tot).replace("PKR ","");sub="Total assets";}
 else{segs=[{l:"Liabilities",v:45,c:"#ef5da8"},{l:"Equity",v:55,c:"#19bda9"}];top="100M";sub="Total assets";}
 const tot=segs.reduce((a,b)=>a+b.v,0);
 $("chart-donut").innerHTML=chartDonut(segs,top,sub)+`<div class="donut-legend"><div><i style="background:#705cf6"></i><b>Assets</b><span>${realD?"= Liabilities + Equity":"= Liabilities + Equity (illustrative)"}</span></div>${segs.map(g=>`<div><i style="background:${g.c}"></i><b>${g.l}</b><span>${(g.v/tot*100).toFixed(1)}% · ${realD?moneyFmt(g.v):"PKR "+g.v+"M"}</span></div>`).join("")}</div>`;
 $("chart-donut-badge").textContent=realD?"From your documents":"Illustrative";$("chart-donut-badge").className="chart-badge "+(realD?"live":"");
 $("chart-donut-sub").textContent=realD?"Balance-sheet composition from the uploaded reports.":"Illustrative balance-sheet composition in PKR millions.";
 const c=calc(),tiers=[["Micro","Up to PKR 30M","#19bda9"],["Small","PKR 30M – 400M","#705cf6"],["Medium","PKR 400M – 2,000M","#f29a1f"]];
 $("size-tiers").innerHTML=tiers.map(t=>`<div class="tier ${c.size===t[0]?"active":""}" style="--tc:${t[2]}"><b>${t[0]}</b><small>${t[1]}</small>${c.size===t[0]?'<em>Your business</em>':""}</div>`).join("");
 $("size-note").textContent=c.size==="Unavailable"?"Upload reports with a turnover figure to classify the business.":c.size==="Above medium threshold"?"Reported turnover is above the configured Medium band.":`Classified as ${c.size} using extracted turnover of ${moneyFmt(c.rev)}. Confirm the current SBP definition before relying on this.`;
 const P=x=>x==null?"Unavailable":(x*100).toFixed(1)+"%";
 const rr=[["Net profit margin","Net profit / Revenue × 100","Measures profitability",P(c.netMargin)],["Gross profit margin","Gross profit / Revenue × 100","Measures production or trading profitability",P(c.grossMargin)],["Current ratio","Current assets / Current liabilities","Measures short-term liquidity",c.current==null?"Unavailable":c.current.toFixed(2)+"×"],["Return on assets","Net profit / Total assets × 100","Measures asset efficiency",P(c.roa)],["Debt-to-asset ratio","Total liabilities / Total assets × 100","Measures financial leverage",P(c.liabilitiesAssets)]];
 $("ratio-table").innerHTML=rr.map(r=>`<tr><td><strong>${r[0]}</strong></td><td><code>${r[1]}</code></td><td>${r[2]}</td><td class="num"><b>${r[3]}</b></td></tr>`).join("");
}

/* ================= Loan scheme roles + colorful PDF report (v5) ================= */
function schemeRole(name){
 const R={
  "SBP SME category":"Sorts the business into Micro, Small or Medium. Banks use this class to decide which SME rules, limits and schemes apply to you.",
  "SME category":"Sorts the business into Micro, Small or Medium. Banks use this class to decide which SME rules, limits and schemes apply to you.",
  "Per-party exposure ceiling":"Caps how much a bank can lend in total to one borrower under SME rules, so it shows whether the requested amount fits the category.",
  "Clean / cash-flow-based facility":"Financing approved mainly on the business's cash flows instead of collateral. It is the route for businesses without much security to pledge.",
  "SAAF / I-SAAF":"SME Asaan Finance (SAAF) and its Islamic version (I-SAAF) are SBP-linked schemes meant to help SMEs, especially those new to bank borrowing, get financing with reduced collateral requirements.",
  "Women Entrepreneurs scheme":"Concessional financing meant to help women-owned businesses start or grow. It typically has a lower size cap and a limit on the markup charged.",
  "Working-capital financing":"Short-term funding for day-to-day needs such as stock, raw material and customer credit, repaid from the normal sales cycle.",
  "Cash-flow-based financing":"Lets the bank lend against proven operating cash flow and bank-account activity, so statements matter more than assets.",
  "Renewable energy financing":"Longer-term funding for solar and other renewable-energy projects that cut energy costs. Only qualifying projects are eligible.",
  "Small & Rural Credit Guarantee":"A guarantee that shares part of the bank's loss if a small or rural borrower defaults, which makes banks more willing to lend where collateral is thin.",
  "Requested loan amount":"Needed to compare your request against category ceilings and scheme caps."};
 return R[name]||"Indicative financing route; confirm terms with a participating bank.";
}
function buildReportHTML(){
 renderCharts();
 const c=calc(),g=id=>$(id)?$(id).innerHTML:"",t=id=>$(id)?$(id).textContent:"";
 const date=new Date().toLocaleDateString("en-GB",{day:"2-digit",month:"long",year:"numeric"});
 const evid=state.records.length?state.records.map(r=>`<tr><td><strong>${esc(r.label)}</strong></td><td>${moneyFmt(r.value)}</td><td>${esc(r.period)}</td><td>${esc(r.source)} · p.${esc(r.page)}</td></tr>`).join(""):'<tr><td colspan="4">No figures were extracted.</td></tr>';
 const P=x=>x==null?"Unavailable":(x*100).toFixed(1)+"%";
 const kpis=[["Financial health",c.score==null?"—":c.score+"/100",c.score==null?"Insufficient evidence":c.score>=75?"Stronger reported indicators":c.score>=50?"Mixed indicators":"Pressure indicators","#705cf6"],["Latest revenue",moneyFmt(c.rev),"Annual turnover","#19bda9"],["Business size",c.size,"By reported turnover","#f29a1f"],["Documents analysed",String(state.docs.length),state.docs.reduce((s,d)=>s+d.pages,0)+" pages read","#ef5da8"]];
 const bank=bankState.docs.length?`<h2>Bank statement summary</h2><table><thead><tr><th>Statement</th><th>Bank</th><th>Transactions</th><th>Credits</th><th>Debits</th><th>Opening</th><th>Closing</th><th>Balances</th></tr></thead><tbody>${bankState.docs.map(d=>`<tr><td>${esc(d.name)}</td><td>${esc(d.bank)}</td><td>${d.rows.length}</td><td>${bankMoney(d.credits)}</td><td>${bankMoney(d.debits)}</td><td>${bankMoney(d.opening)}</td><td>${bankMoney(d.closing)}</td><td>${d.reconciles==null?"—":d.reconciles?"✓ Reconciles":"✗ Check"}</td></tr>`).join("")}</tbody></table>`:"";
 const css=`@page{size:A4;margin:11mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{margin:0;font-family:'DM Sans',Arial,sans-serif;color:#18223d;font-size:11px;line-height:1.5}
 .hd{border-radius:16px;padding:22px 26px;color:#fff;background:linear-gradient(115deg,#6757ed,#7766f5 55%,#23bfb2)}.hd small{letter-spacing:2px;font-size:9px;font-weight:700;opacity:.85}.hd h1{font:800 24px Manrope,Arial,sans-serif;margin:6px 0 10px}.hd div{display:flex;gap:22px;flex-wrap:wrap;font-size:10.5px}.hd b{font-weight:700}
 h2{font:800 14px Manrope,Arial,sans-serif;margin:20px 0 8px;padding-left:10px;border-left:4px solid #705cf6;break-after:avoid}
 .kp{display:grid;grid-template-columns:repeat(4,1fr);gap:9px;margin-top:12px}.k{border-radius:12px;padding:12px;border:1px solid #e8eaf4;border-top:4px solid var(--kc);break-inside:avoid}.k small{display:block;font-size:9px;color:#8b95af;font-weight:700}.k b{display:block;font:800 17px Manrope,Arial,sans-serif;margin:5px 0 2px;color:#273353}.k span{font-size:9px;color:#9aa2b7}
 .cg{display:grid;grid-template-columns:1fr 1fr;gap:10px}.cc{border:1px solid #e8eaf4;border-radius:12px;padding:12px;break-inside:avoid}.cc h3{font:800 12px Manrope,Arial,sans-serif;margin:0 0 2px}.cc p{font-size:9px;color:#8b95af;margin:0 0 4px}
 .chart-svg{width:100%;height:auto;display:block}.chart-svg .ax{font:500 10px Arial;fill:#8e98b1}.chart-svg .ax.lab{font-weight:700;fill:#5f6a88;font-size:11px}.chart-svg .val{font:700 11px Arial;fill:#273353}.chart-svg .na{font:600 11px Arial;fill:#b0b7cb}
 .donut-wrap{display:flex;align-items:center;gap:14px}.donut-svg{width:150px;height:150px}.dc-top{font:800 15px Arial;fill:#273353}.dc-sub{font:500 9px Arial;fill:#8e98b1}.donut-legend{display:grid;gap:8px;font-size:10px}.donut-legend div{display:grid;grid-template-columns:12px auto;column-gap:7px}.donut-legend i{width:12px;height:12px;border-radius:4px;grid-row:span 2}.donut-legend span{color:#8e98b1;font-size:9px}
 .chart-badge{float:right;font-size:8px;font-weight:700;padding:3px 8px;border-radius:12px;background:#fff5e7;color:#a8741f}.chart-badge.live{background:#eaf9f5;color:#18917b}
 .tiers{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.tier{border:1.5px solid #eceef7;border-radius:10px;padding:12px 8px;text-align:center}.tier b{display:block;font:800 14px Manrope,Arial,sans-serif;color:#7e89a8}.tier small{font-size:9px;color:#9aa3b8}.tier.active{border-color:var(--tc);background:color-mix(in srgb,var(--tc) 12%,#fff)}.tier.active b{color:var(--tc)}.tier em{display:block;font-style:normal;font-size:9px;font-weight:700;color:var(--tc)}
 table{width:100%;border-collapse:collapse;font-size:10px}th{text-align:left;background:#f0efff;color:#5c4fd6;font-size:9px;letter-spacing:.5px;padding:7px 8px}td{padding:7px 8px;border-bottom:1px solid #eef0f6}tr{break-inside:avoid}td.num,th.num{text-align:right}td code{background:#f4f5fb;padding:2px 5px;border-radius:4px;font-size:9px}
 .two{display:grid;grid-template-columns:1fr 1fr;gap:10px}.box{border:1px solid #e8eaf4;border-radius:12px;padding:12px;break-inside:avoid}.box h3{font:800 12px Manrope,Arial,sans-serif;margin:0 0 8px}
 .check-item,.scheme-item,.missing-item{display:flex;gap:9px;align-items:flex-start;padding:8px 9px;border:1px solid #eff0f6;border-radius:9px;margin-bottom:6px;break-inside:avoid}.check-item b,.scheme-item b,.missing-item b{display:block;font-size:10.5px}.check-item small,.scheme-item small,.missing-item small{display:block;font-size:9.5px;color:#6f7a96;margin-top:2px}.scheme-item small.role{color:#5c4fd6;background:#f4f2ff;border-radius:6px;padding:4px 6px;margin-top:5px}
 .check-mark{width:20px;height:20px;border-radius:7px;background:#eaf9f5;color:#169c83;display:inline-grid;place-items:center;font-size:11px;flex:none}.check-mark.warn{background:#fff5e8;color:#d38a35}.scheme-state{margin-left:auto;font-size:8px;font-weight:700;white-space:nowrap;color:#8a6b30;background:#fff5e7;padding:4px 7px;border-radius:12px}
 .loan-big{font:800 20px Manrope,Arial,sans-serif;color:#6758e6}.loan-big small{font:500 9px Arial;color:#8c96ad}.loan-line{display:flex;justify-content:space-between;border-top:1px solid #eff0f6;padding:6px 0;font-size:10px;color:#8490aa}.loan-line b{color:#2d395a}.tax-reconcile small{display:block;font-size:9.5px;color:#6f7a96}
 .note{margin-top:18px;padding:10px 12px;border-radius:10px;background:#fff9ed;border:1px solid #f8edcf;color:#907343;font-size:9.5px}.ft{margin-top:12px;font-size:9px;color:#9aa3b8;text-align:center}.intro{font-size:10px;color:#6f7a96;margin:0 0 8px}`;
 return `<!doctype html><html><head><meta charset="utf-8"><title>FinSight Assessment - ${esc(state.company||"Report")}</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Manrope:wght@700;800&display=swap"><style>${css}</style></head><body>
 <div class="hd"><small>FINSIGHT · BUSINESS FINANCIAL INTELLIGENCE</small><h1>Assessment Report${state.company?" — "+esc(state.company):""}</h1><div><span><b>Generated:</b> ${date}</span><span><b>Loan purpose:</b> ${esc(state.loanPurpose||"Not supplied")}</span><span><b>Requested amount:</b> ${$("requestedLoan").value?moneyFmt(Number($("requestedLoan").value)):"Not supplied"}</span></div></div>
 <div class="kp">${kpis.map(k=>`<div class="k" style="--kc:${k[3]}"><small>${k[0].toUpperCase()}</small><b>${esc(k[1])}</b><span>${esc(k[2])}</span></div>`).join("")}</div>
 <h2>Financial graphs</h2><div class="cg">
  <div class="cc"><span class="${$("chart-bar-badge").className}">${t("chart-bar-badge")}</span><h3>Revenue vs Profit</h3><p>${t("chart-bar-sub")}</p>${g("chart-bar")}</div>
  <div class="cc"><span class="${$("chart-line-badge").className}">${t("chart-line-badge")}</span><h3>Cash Flow</h3><p>${t("chart-line-sub")}</p>${g("chart-line")}</div>
  <div class="cc"><span class="${$("chart-donut-badge").className}">${t("chart-donut-badge")}</span><h3>Assets vs Liabilities</h3><p>${t("chart-donut-sub")}</p><div class="donut-wrap">${g("chart-donut")}</div></div>
  <div class="cc"><h3>Business size classification</h3><p>${esc(t("size-note"))}</p><div class="tiers">${g("size-tiers")}</div></div></div>
 <h2>Financial ratios</h2><table><thead><tr><th>Ratio</th><th>Formula</th><th>Purpose</th><th class="num">Value</th></tr></thead><tbody>${g("ratio-table")}</tbody></table>
 <h2>Tax assessment</h2><div class="two"><div class="box"><h3>Evidence checks</h3>${g("tax-checks")}</div><div class="box"><h3>Tax vs. bank deposits</h3><div class="tax-reconcile">${g("tax-reconcile")}</div></div></div>
 ${bank}
 <h2>Loan assessment</h2><div class="box">${g("loan-summary")}</div>
 <h2>Loan schemes and their role</h2><p class="intro">Each line explains what the scheme does for a borrower, then whether your documents point to it. These are indicative matches only. Confirm current availability, limits and rates with a participating bank and the State Bank of Pakistan.</p>${g("scheme-results")}
 <h2>Information still needed</h2>${g("missing-list")}
 <h2>Extracted evidence</h2><table><thead><tr><th>Item</th><th>Value</th><th>Period</th><th>Source</th></tr></thead><tbody>${evid}</tbody></table>
 <div class="note"><b>Limitations:</b> Automated preliminary analysis from uploaded PDFs. It does not verify FBR filing, e-CIB, collateral, authenticity of bank statements, actual loan eligibility or lender approval. Check extracted figures against the source documents. Illustrative charts are labelled and are not company data.</div>
 <div class="ft">FinSight · Prototype · Not a credit decision, tax verification or official SBP eligibility confirmation</div></body></html>`;
}
function printReport(){
 if(!state.docs.length)return toast("Upload at least one report first.");
 const f=document.createElement("iframe");f.style.cssText="position:fixed;right:0;bottom:0;width:0;height:0;border:0";
 f.onload=()=>{const w=f.contentWindow;w.onafterprint=()=>setTimeout(()=>f.remove(),500);(w.document.fonts?w.document.fonts.ready:Promise.resolve()).then(()=>setTimeout(()=>{w.focus();w.print()},400))};
 document.body.appendChild(f);f.srcdoc=buildReportHTML();
 toast("In the print window choose “Save as PDF” (turn on Background graphics for full colour).");
}
$("download-report").onclick=printReport;
