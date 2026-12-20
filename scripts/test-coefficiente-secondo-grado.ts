/* La formula di lavoro non deve riproporre un'espressione precedente nel
 * box del coefficiente a quando l'operazione mostra già la forma normale.
 * Dati esclusivamente sintetici; non usa servizi o database. */
import assert from 'node:assert/strict';
import katex from 'katex';
import {buildEquation, numericAnswer, type SolutionDomain} from '../src/lib/equazioni';
import {buildNumericalEquation} from '../src/lib/numericExercise';
import {buildEquationPills,pillLatex} from '../src/lib/equationProgress';
import {buildEquationPdfHtml} from '../src/lib/equationPdf';
import {quadraticCoefficientPresentation} from '../src/lib/quadraticCoefficientGuide';
import {stepHasNestedFraction} from '../src/lib/numericLateClearing';

/* operation: forma normale del certificato di base; numericOperation: forma normale letta nel percorso numerico quando i coefficienti
 * frazionari sono già stati eliminati moltiplicando i due membri per il denominatore comune. */
const cases:{input:string;domain?:SolutionDomain;coefficients:[string,string,string];operation:string;numericOperation?:string;answers:string[]}[]=[
 {input:'(2*x+3)/(3*x-1)+(2*x+1)/(3*x)=0',coefficients:['12','10','-1'],operation:'12x^{2}+10x-1=0',answers:['-5/12+(1/12)*sqrt(37)','-5/12-(1/12)*sqrt(37)']},
 {input:'(2*x+3)*3*x+(2*x+1)*(3*x-1)=0',coefficients:['12','10','-1'],operation:'12x^{2}+10x-1=0',answers:['-5/12+(1/12)*sqrt(37)','-5/12-(1/12)*sqrt(37)']},
 {input:'x^2-5*x+6=0',coefficients:['1','-5','6'],operation:'x^{2}-5x+6=0',answers:['3','2']},
 {input:'-2*x^2+3*x+5=0',coefficients:['-2','3','5'],operation:'-2x^{2}+3x+5=0',answers:['-1','5/2']},
 {input:'(x^2-1)/2=(5*x-5)/4',coefficients:['1/2','-5/4','3/4'],operation:'\\frac{1}{2}x^{2}-\\frac{5}{4}x+\\frac{3}{4}=0',numericOperation:'2x^{2}-5x+3=0',answers:['3/2','1']},
 {input:'((x+1)*(x+2))/(x-1)=2',coefficients:['1','1','4'],operation:'x^{2}+x+4=0',answers:[]},
 {input:'sqrt(x+2)=x',coefficients:['-1','1','2'],operation:'-x^{2}+x+2=0',answers:['2']},
 {input:'(x+1)*(x-2)=0',coefficients:['1','-1','-2'],operation:'x^{2}-x-2=0',answers:['2','-1']},
 {input:'x^4-5*x^2+4=0',coefficients:['1','-5','4'],operation:'t^{2}-5t+4=0',answers:['2','-2','1','-1']},
 {input:'x^2+2*x+5=0',domain:'complex',coefficients:['1','2','5'],operation:'x^{2}+2x+5=0',answers:['(-1)+(2)*i','(-1)-(2)*i']},
];
const student={nome:'Prova',cognome:'Fittizio',data:'01/01/2000',classe:'TEST'};
for(const {input,domain='real',coefficients,operation,numericOperation,answers} of cases){
 const exercise=buildNumericalEquation(input,domain);
 const base=buildEquation(input,domain);
 const foundBase=base.steps.filter(s=>/(?:^|·\s*)Coefficiente a$/i.test(s.title)&&s.solvedLeftLatex==='a');
 assert.equal(foundBase.length,1,`${input}: manca il coefficiente a nel certificato base`);
 assert.equal(foundBase[0].operationLatex,operation,`${input}: non è mostrata la forma normale`);
 assert.equal(numericAnswer(foundBase[0].expected,coefficients[0]),'correct',`${input}: coefficiente a errato`);
 katex.renderToString(foundBase[0].operationLatex!,{throwOnError:true,strict:false});

 // Nel percorso numerico per studenti BES/discalculia i coefficienti a, b, c non sono box passivi,
 // ma sono mostrati nella guida sopra il box di calcolo effettivo del delta.
 assert(!exercise.steps.some(s=>/(?:^|·\s*)Coefficiente [abc]$/i.test(s.title)),`${input}: non devono restare box passivi di lettura dei coefficienti`);
 const deltaStep=exercise.steps.find(s=>/Calcolo il delta$/i.test(s.title));
 assert(deltaStep,`${input}: manca il box di calcolo del delta`);
 assert.notEqual(deltaStep.formulaLabel,'EQUAZIONE DI LAVORO',`${input}: ritorna l’equazione precedente nel delta`);
 const coeffGuide=deltaStep.guideBefore?.find(g=>/coefficienti con il loro segno/i.test(g.text));
 assert(coeffGuide?.latex?.includes(numericOperation??operation),`${input}: manca la forma normale nella guida del delta`);
 assert(!exercise.steps.some(stepHasNestedFraction),`${input}: frazione dentro una frazione`);
 assert(coeffGuide?.latex?.includes('a=')&&coeffGuide.latex.includes('b=')&&coeffGuide.latex.includes('c='),`${input}: mancano a, b, c nella guida del delta`);
 katex.renderToString(coeffGuide!.latex!,{throwOnError:true,strict:false});

 assert.deepEqual([...exercise.answers].sort(),[...answers].sort(),`${input}: soluzioni modificate`);
 assert(!exercise.steps.some(s=>/verifica/i.test(s.title)),`${input}: riappare una verifica visibile`);
 assert(exercise.steps.filter(s=>/Calcolo il delta$/i.test(s.title)).length===1,`${input}: delta frammentato`);
 assert(exercise.steps.filter(s=>/Calcolo [xt][₁₂]$/i.test(s.title)).length<=2,`${input}: formule frammentate`);
 const pills=buildEquationPills(exercise).map(pillLatex);
 const complete=buildEquationPdfHtml({student,exercise,answers:exercise.steps.map(s=>({value:s.expected,attempts:1,revealed:false}))},'https://example.test');
 assert(!complete.includes('EQUAZIONE DI LAVORO')&&!complete.includes('Porto tutto a sinistra'));
 assert(!/pdf-verifica-titolo/i.test(complete));
 for(const pill of pills)katex.renderToString(pill,{throwOnError:true,strict:false});
}
const legacy=Object.freeze({title:'Equazione ottenuta · Coefficiente a',prompt:'Porto tutto a sinistra e individuo il coefficiente del termine di secondo grado.',kind:'number' as const,expected:'12',operationLatex:'12x^{2}+10x-1=0',solvedLeftLatex:'a',formula:'(2*x+3)*3*x+(2*x+1)*(3*x-1)=0',formulaLabel:'EQUAZIONE DI LAVORO'});
assert.deepEqual(quadraticCoefficientPresentation(legacy),{prompt:'Individuo il coefficiente del termine di secondo grado.',hidePreviousWorkingEquation:true,visibleGuides:[]});
assert.equal(legacy.formulaLabel,'EQUAZIONE DI LAVORO','La sessione originaria non deve essere modificata');
const other={...legacy,title:'Equazione ottenuta · altro calcolo'};
assert.deepEqual(quadraticCoefficientPresentation(other),{prompt:other.prompt,hidePreviousWorkingEquation:false,visibleGuides:[]},'Non nascondere formule degli altri tipi di box');
const reminder={...legacy,formulaLabel:'FORMULA DI RIFERIMENTO'};
assert.equal(quadraticCoefficientPresentation(reminder).hidePreviousWorkingEquation,false,'Non nascondere formule di riferimento utili');
const duplicate={text:'Dopo i calcoli svolti, raccolgo i termini mantenendo i segni.',latex:'12\\cdot x^{2}+10\\cdot x-1=0'};
const domainGuide={text:'Conservo le condizioni di esistenza originali.',latex:'x\\ne0'};
const otherGuide={...duplicate,latex:'12x^{2}+10x+1=0'};
const savedWithGuides={...legacy,guideBefore:[domainGuide,duplicate,otherGuide]};
assert.deepEqual(quadraticCoefficientPresentation(savedWithGuides).visibleGuides,[domainGuide,otherGuide],'Nascondere soltanto la guida davvero duplicata, non le condizioni o formule diverse');
assert.equal(savedWithGuides.guideBefore.length,3,'Non modificare le guide nella sessione salvata');
assert.deepEqual(quadraticCoefficientPresentation({...savedWithGuides,title:'Altro passo'}).visibleGuides,savedWithGuides.guideBefore,'Le guide degli altri box restano visibili');
const rational=buildNumericalEquation(cases[0].input);
const conditions=rational.steps.filter(s=>/Condizioni di esistenza/i.test(s.title));
assert.equal(conditions.length,2,'Le due condizioni di esistenza iniziali devono restare nei box');
assert.deepEqual(conditions.map(s=>s.expected),['1/3','0']);
assert(conditions[1].progressLatex?.includes('x\\ne')&&conditions[1].progressLatex?.includes('0'));
const radical=buildNumericalEquation('sqrt(x+2)=x');
assert(radical.steps.some(s=>s.guideBefore?.some(g=>/condizion/i.test(g.text))),'Le condizioni di esistenza del radicale devono restare visibili');
const radicalFirst=radical.steps.find(s=>/Calcolo il delta$/i.test(s.title))!;
const radicalGuides=radicalFirst.guideBefore||[];
assert(radicalGuides.some(g=>/condizion/i.test(g.text))&&radicalGuides.some(g=>/quadrato/i.test(g.text)),'La presentazione deve conservare dominio e trasformazione utili');
assert(!radicalGuides.some(g=>g.text===duplicate.text),'Non ripetere la forma normale identica');
assert(radical.finalGuide?.some(g=>/esclu/i.test(g.text)),'I candidati esclusi devono restare segnalati');
console.log(`PASS coefficiente a: ${cases.length} percorsi, foto riprodotta, forma normale, istruzioni, condizioni, radici, pillole e PDF.`);

