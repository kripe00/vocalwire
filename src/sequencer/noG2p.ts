import { PhonemeCode } from '../dsp/types';
import { isVowelPhoneme } from './PhonemeTable';

/**
 * Embedded Classical Choral Østnorsk lexicon of common, poetic, liturgical, and irregular words.
 */
const RAW_NO_DICT = `
alle:AA LL SCH
alltid:AA LL T IY
alt:AA LL T
andre:AA N D RR SCH
av:AA V
barn:B AA RR N
begge:B EH G SCH
blant:B LL AA N T
bli:B LL IY
blir:B LL IY RR
blod:B LL OO
blå:B LL OA
bløt:B LL OE T
bort:B OO RR T
borte:B OO RR T SCH
bølger:B OE LL G SCH RR
bønn:B OE N
dag:D AA G
dager:D AA G SCH RR
dal:D AA LL
de:D IY
deg:D EI
den:D EH N
denne:D EH N SCH
der:D AE RR
deres:D EE RR SCH S
det:D EE
dette:D EH T SCH
din:D IY N
ditt:D IH T
drøm:D RR OE M
drømme:D RR OE M SCH
drømmer:D RR OE M SCH RR
du:D UU
dyp:D YY P
dypt:D YY P T
død:D OE
egen:EE G SCH N
ei:EI
eller:EH LL SCH RR
elsker:EH LL S K SCH RR
en:EH N
ende:EH N SCH
eng:EH NG
engel:EH NG SCH LL
engler:EH NG LL SCH RR
enn:EH N
er:AE RR
et:EH T
ett:EH T
evig:EE V IY
evighet:EE V IY HH EE T
falle:F AA LL SCH
faller:F AA LL SCH RR
far:F AA RR
farge:F AA RR G SCH
favn:F AA V N
finne:F IH N SCH
finner:F IH N SCH RR
fjell:F Y EH LL
fjern:F Y AE RR N
fjerne:F Y AE RR N SCH
fjord:F Y OO RR
flamme:F LL AA M SCH
flammer:F LL AA M SCH RR
flyr:F LL YY RR
for:F AO RR
forbi:F AO RR B IY
fra:F RR AA
fred:F RR EE
frem:F RR EH M
fri:F RR IY
før:F OE RR
få:F OA
får:F OA RR
gi:Y IY
gir:Y IY RR
gjemme:Y EH M SCH
gjennom:Y EH N AO M
glede:G LL EE D SCH
glemme:G LL EH M SCH
glimmer:G LL IH M SCH RR
glød:G LL OE
gløde:G LL OE D SCH
gløder:G LL OE D SCH RR
god:G OO
gull:G UU LL
gyllen:Y YY LL SCH N
gå:G OA
går:G OA RR
gått:G AO T
ha:HH AA
han:HH AA N
har:HH AA RR
harmoni:HH AA RR M OO N IY
hav:HH AA V
havet:HH AA V SCH
hei:HH EI
hele:HH EE LL SCH
hellig:HH EH LL IY
himmel:HH IH M SCH LL
himmelen:HH IH M SCH LL SCH N
hjem:Y EH M
hjerte:Y AE RR T SCH
hjerter:Y AE RR T SCH RR
hos:HH OO S
hun:HH UU N
hvem:V EH M
hver:V AE RR
hvil:V IY LL
hvile:V IY LL SCH
hvis:V IH S
hvit:V IY T
hvor:V OO RR
hvordan:V OO RR D AA N
hånd:HH OA N
håp:HH OA P
håper:HH OA P SCH RR
høy:HH OEY
høyt:HH OEY T
hør:HH OE RR
høre:HH OE RR SCH
hører:HH OE RR SCH RR
i:IY
ieva:Y EE V AA
ikke:IH K SCH
ild:IH LL
inn:IH N
inne:IH N SCH
jeg:Y EI
jord:Y OO RR
jorden:Y OO RR D SCH N
jul:Y UU LL
kald:K AA LL
kalde:K AA LL SCH
kan:K AA N
kjenne:KJ EH N SCH
kjenner:KJ EH N SCH RR
kjær:KJ AE RR
kjære:KJ AE RR SCH
kjærlighet:KJ AE RR LL IY HH EE T
klang:K LL AA NG
klanger:K LL AA NG SCH RR
klar:K LL AA RR
klare:K LL AA RR SCH
kom:K AO M
komme:K AO M SCH
kommer:K AO M SCH RR
kor:K OO RR
kraft:K RR AA F T
kun:K UU N
land:LL AA N
lang:LL AA NG
langt:LL AA NG T
la:LL AA
ler:LL EE RR
leve:LL EE V SCH
lever:LL EE V SCH RR
ligge:LL IH G SCH
liv:LL IY V
livet:LL IY V SCH
lykke:LL YY K SCH
lys:LL YY S
lyse:LL YY S SCH
lyser:LL YY S SCH RR
lyst:LL YY S T
lytt:LL YY T
man:M AA N
mange:M AA NG SCH
med:M EE
meg:M EI
mellom:M EH LL AO M
men:M EH N
mer:M EE RR
mild:M IH LL
milde:M IH LL SCH
min:M IY N
mine:M IY N SCH
mitt:M IH T
mod:M OO
mot:M OO T
må:M OA
måne:M OA N SCH
månen:M OA N SCH N
natt:N AA T
natten:N AA T SCH N
nattens:N AA T SCH N S
ned:N EE
noen:N OO SCH N
nord:N OO RR
ny:N YY
nytt:N YY T
nær:N AE RR
nå:N OA
når:N OA RR
og:AO
om:AO M
opp:AO P
ord:OO RR
oss:AO S
over:AO V SCH RR
på:P OA
regn:RR EI N
ren:RR EE N
rene:RR EE N SCH
ro:RR OO
rom:RR AO M
rundt:RR UU N T
rød:RR OE
sakte:S AA K T SCH
sang:S AA NG
sangen:S AA NG SCH N
se:S EE
seg:S EI
ser:S EE RR
si:S IY
sier:S IY SCH RR
sin:S IY N
sine:S IY N SCH
sjel:SH EE LL
sjelenes:SH EE LL SCH N SCH S
skal:S K AA LL
skinn:SH IH N
skinner:SH IH N SCH RR
skog:S K OO G
skygge:SH YY G SCH
skygger:SH YY G SCH RR
slik:S LL IY K
smil:S M IY LL
smiler:S M IY LL SCH RR
snø:S N OE
sol:S OO LL
sola:S OO LL AA
solaris:S OO LL AA RR IH S
solen:S OO LL SCH N
som:S AO M
sommer:S AO M SCH RR
sorg:S AO RR G
sov:S AO V
sover:S AO V SCH RR
speil:S P EI LL
stemme:S T EH M SCH
stemmer:S T EH M SCH RR
sterk:S T AE RR K
stille:S T IH LL SCH
stjerne:S T Y AE RR N SCH
stjernelys:S T Y AE RR N SCH LL YY S
stjerner:S T Y AE RR N SCH RR
stjernerom:S T Y AE RR N SCH RR AO M
stor:S T OO RR
store:S T OO RR SCH
stråle:S T RR OA LL SCH
stråler:S T RR OA LL SCH RR
svak:S V AA K
svart:S V AA RR T
svar:S V AA RR
syng:S YY NG
synge:S YY NG SCH
synger:S YY NG SCH RR
sølv:S OE LL
sølvgrå:S OE LL G RR OA
søt:S OE T
søte:S OE T SCH
så:S OA
ta:T AA
takk:T AA K
tanker:T AA NG K SCH RR
tid:T IY
til:T IH LL
tind:T IH N
tinder:T IH N SCH RR
to:T OO
tone:T OO N SCH
toner:T OO N SCH RR
tre:T RR EE
tro:T RR OO
tunge:T UU NG SCH
tusen:T UU S SCH N
under:UU N SCH RR
ut:UU T
ute:UU T SCH
vaker:V AA K SCH RR
vakkert:V AA K SCH RR T
varm:V AA RR M
varme:V AA RR M SCH
vann:V AA N
ved:V EE
vei:V EI
veien:V EI SCH N
verden:V AE RR D SCH N
vi:V IY
vil:V IH LL
vind:V IH N
vinden:V IH N SCH N
vinger:V IH NG SCH RR
vinter:V IH N T SCH RR
vise:V IY S SCH
vår:V OA RR
våken:V OA K SCH N
våkne:V OA K N SCH
våkner:V OA K N SCH RR
ære:AE RR SCH
øye:OEY SCH
øyne:OEY N SCH
ånd:OA N
ånde:OA N SCH
ånder:OA N D SCH RR
år:OA RR
aldri:AA LL D RR IY
gamle:G AA M LL SCH
gammelt:G AA M SCH LL T
glasset:G LL AA S SCH
glemmes:G LL EH M SCH S
kveld:K V EH LL
løfter:LL OE F T SCH RR
minnes:M IH N SCH S
vennskap:V EH N S K AA P
daisy:D EI S IY
nok:N AO K
setet:S EE T SCH
sykkel:S YY K SCH LL
vogn:V AO NG N
blind:B LL IH N
deilig:D EI LL IY
fortapt:F AO RR T AA P T
frelste:F RR EH LL S T SCH
guds:G UU T S
nåde:N OA D SCH
paradis:P AA RR AA D IY S
pilgrimsgang:P IH LL G RR IH M S G AA NG
prektig:P RR EH K T IY
riker:RR IY K SCH RR
skjønn:SH OE N
fagre:F AA G RR SCH
fram:F RR AA M
grønne:G RR OE N SCH
lav:LL AA V
loch:LL AO K
lomond:LL OO M SCH N D
møtes:M OE T SCH S
ofte:AO F T SCH
pleide:P LL EI D SCH
skottland:S K AO T LL AA N
strand:S T RR AA N
strender:S T RR EH N SCH RR
står:S T OA RR
tar:T AA RR
å:OA
brukte:B RR UU K T SCH
etter:EH T SCH RR
hjemme:Y EH M SCH
igjen:IY Y EH N
krone:K RR OO N SCH
nei:N EI
rikdom:RR IY K D AO M
vandrer:V AA N D RR SCH RR
var:V AA RR
vill:V IH LL
whiskey:V IH S K IY
øl:OE LL
all:AA LL
beste:B EH S T SCH
drukner:D RR UU K N SCH RR
dråpen:D RR OA P SCH N
dør:D OE RR
fine:F IY N SCH
fineste:F IY N SCH S T SCH
flaske:F LL AA S K SCH
full:F UU LL
gikt:Y IH K T
glem:G LL EH M
hold:HH AO LL
hoste:HH OO S T SCH
ingen:IH NG SCH N
jage:Y AA G SCH
klokskap:K LL OO K S K AA P
kort:K AO RR T
kramper:K RR AA M P SCH RR
krukke:K RR UU K SCH
landet:LL AA N SCH
leger:LL EE G SCH RR
møye:M OEY SCH
piller:P IH LL SCH RR
plager:P LL AA G SCH RR
salver:S AA LL V SCH RR
skjønner:SH OE N SCH RR
skrive:S K RR IY V SCH
slurk:S LL UU RR K
snart:S N AA RR T
sorgen:S AO RR G SCH N
tror:T RR OO RR
trøst:T RR OE S T
venn:V EH N
avskjed:AA V SH EE
ba:B AA
ben:B EE N
ble:B LL EE
bratte:B RR AA T SCH
drikker:D RR IH K SCH RR
dypblåe:D YY P B LL OA SCH
fattig:F AA T IY
fele:F EE LL SCH
fest:F EH S T
fløyte:F LL OEY T SCH
forstummer:F AO RR S T UU M SCH RR
fyll:F YY LL
følge:F OE LL SCH
gikk:Y IH K
gjest:Y EH S T
gjett:Y EH T
glade:G LL AA D SCH
glans:G LL AA N S
glass:G LL AA S
gyllene:Y YY LL SCH N SCH
gåten:G OA T SCH N
henrulle:HH EH N RR UU LL SCH
himlen:HH IH M LL SCH N
honning:HH AO N IH NG
hånden:HH OA N SCH N
høye:HH OEY SCH
ja:Y AA
kjente:KJ EH N T SCH
klarere:K LL AA RR SCH RR SCH
krita:K RR IY T AA
kroa:K RR OO AA
latter:LL AA T SCH RR
li:LL IY
litt:LL IH T
lomme:LL AO M SCH
myk:M YY K
pepper:P EH P SCH RR
pilgrimssang:P IH LL G RR IH M S AA NG
rekk:RR EH K
sjelens:SH EE LL SCH N S
skatt:S K AA T
sky:SH YY
skyggedal:SH YY G SCH D AA LL
skål:S K OA LL
slekt:S LL EH K T
slekters:S LL EH K T SCH RR S
slår:S LL OA RR
stemning:S T EH M N IH NG
sterkere:S T AE RR K SCH RR SCH
svarte:S V AA RR T SCH
tider:T IY D SCH RR
tom:T AO M
varmer:V AA RR M SCH RR
vel:V EH LL
venneskål:V EH N SCH S K OA LL
vert:V AE RR T
vinteren:V IH N T SCH RR SCH N
vårt:V OA RR T
ølet:OE LL SCH
brenner:B RR EH N SCH RR
brunel:B RR UU N EH LL
damp:D AA M P
eliksir:EH LL IH K S IY RR
eoghain:OW SCH N
fot:F OO T
grave:G RR AA V SCH
gutter:G UU T SCH RR
herlige:HH AE RR LL IY SCH
hjalp:Y AA LL P
hva:V AA
inis:IH N IH SH
klart:K LL AA RR T
krem:K RR EE M
krystall:K RR YY S T AA LL
lamme:LL AA M SCH
lesker:LL EH S K SCH RR
livets:LL IY V SCH T S
lykkestein:LL YY K SCH S T EI N
lyn:LL YY N
mester:M EH S T SCH RR
mildt:M IH LL T
sennep:S EH N EH P
skapt:S K AA P T
spill:S P IH LL
strupe:S T RR UU P SCH
stumme:S T UU M SCH
søtere:S OE T SCH RR SCH
thames:T EH M S
torden:T OO RR D SCH N
tunnel:T UU N EH LL
undres:UU N D RR SCH S
vises:V IY S SCH S
dere:D EE RR SCH
dem:D EH M
hvorfor:V OO RR F AO RR
fordi:F AO RR D IY
bare:B AA RR SCH
også:AO S OA
noe:N OO SCH
her:HH AE RR
tilbake:T IH LL B AA K SCH
være:V AE RR SCH
vært:V AE RR T
blitt:B LL IH T
hadde:HH AA D SCH
hatt:HH AA T
gjøre:Y OE RR SCH
gjør:Y OE RR
gjorde:Y OO RR SCH
gjort:Y OO RR T
sa:S AA
sagt:S AA K T
kommet:K AO M SCH T
sett:S EH T
ga:G AA
gitt:Y IH T
tok:T OO K
tatt:T AA T
vite:V IY T SCH
vet:V EE T
visste:V IH S T SCH
visst:V IH S T
fant:F AA N T
funnet:F UU N SCH T
kjent:KJ EH N T
sto:S T OO
stått:S T AO T
sitte:S IH T SCH
sitter:S IH T SCH RR
satt:S AA T
lå:LL OA
hørte:HH OE RR T SCH
hørt:HH OE RR T
sunget:S UU NG SCH T
elske:EH LL S K SCH
elsket:EH LL S K SCH T
bære:B AE RR SCH
bærer:B AE RR SCH RR
bar:B AA RR
båret:B OA RR SCH T
skinne:SH IH N SCH
skinte:SH IH N T SCH
trodde:T RR OO D SCH
håpe:HH OA P SCH
levde:LL EH V D SCH
gråte:G RR OA T SCH
gråter:G RR OA T SCH RR
lo:LL OO
julekveld:Y UU LL SCH K V EH LL
julenatt:Y UU LL SCH N AA T
englesang:EH NG LL SCH S AA NG
kjæreste:KJ AE RR SCH S T SCH
frelser:F RR EH LL S SCH RR
hyrder:HH YY RR D SCH RR
markens:M AA RR K SCH N S
menneske:M EH N SCH S K SCH
fryd:F RR YY D
idag:IY D AA G
jorda:Y OO RR AA
stjerna:S T Y AE RR N AA
morgen:M AO RR SCH N
kvelden:K V EH LL SCH N
sommeren:S AO M SCH RR SCH N
våren:V OA RR SCH N
høsten:HH OE S T SCH N
fjellet:F Y EH LL SCH
fjorden:F Y OO RR SCH N
skogen:S K OO G SCH N
regnet:RR EI N SCH
snøen:S N OE SCH N
lyset:LL YY S SCH
mørket:M OE RR K SCH
stillhet:S T IH LL HH EE T
godhet:G OO HH EE T
sannhet:S AA N HH EE T
frihet:F RR IY HH EE T
trygghet:T RR YY G HH EE T
vakker:V AA K SCH RR
vakre:V AA K RR SCH
liten:LL IY T SCH N
lille:LL IH LL SCH
små:S M OA
gode:G OO D SCH
godt:G AO T
nye:N YY SCH
gammel:G AA M SCH LL
ung:UU NG
unge:UU NG SCH
mørk:M OE RR K
mørke:M OE RR K SCH
trist:T RR IH S T
ensom:EE N S AO M
sammen:S AA M SCH N
foran:F AO RR AA N
bak:B AA K
langs:LL AA NG S
uten:UU T SCH N
siden:S IY D SCH N
mens:M EH N S
inntil:IH N T IH LL
høst:HH OE S T
bror:B RR OO RR
søster:S OE S T SCH RR
mor:M OO RR
kirke:KJ IH RR K SCH
klokker:K LL AO K SCH RR
klokke:K LL AO K SCH
stjernene:S T Y AE RR N SCH N SCH
englene:EH NG LL SCH N SCH
kongen:K AO NG SCH N
himmelens:HH IH M SCH LL SCH N S
freden:F RR EE D SCH N
gleden:G LL EE D SCH N
kjærligheten:KJ AE RR LL IY HH EE T SCH N
sangene:S AA NG SCH N SCH
drømmene:D RR OE M SCH N SCH
tonene:T OO N SCH N SCH
bakkar:B AA K AA RR
berg:B AE RR G
blei:B LL EI
bogen:B OO G SCH N
byggja:B YY G Y AA
bygt:B YY K T
byter:B YY T SCH RR
bytte:B YY T SCH
dansen:D AA N S SCH N
datt:D AA T
dei:D EI
deim:D EI M
drepa:D RR EE P AA
då:D OA
eg:EE G
eiga:EI G AA
ein:EI N
einaste:EI N AA S T SCH
endå:EH N D OA
faltu:F AA LL T UU
fara:F AA RR AA
fekk:F EH K
fela:F EE LL AA
felle:F EH LL SCH
fenge:F EH NG SCH
fiolin:F IY OO LL IY N
foruten:F AO RR UU T SCH N
gammal:G AA M AA LL
gjekk:Y EH K
gol:G OO LL
grender:G RR EH N SCH RR
gutar:G UU T AA RR
heim:HH EI M
heve:HH EE V SCH
ho:HH OO
hus:HH UU S
jenter:Y EH N T SCH RR
kne:K N EE
kråka:K RR OA K AA
ku:K UU
kua:K UU AA
lat:LL AA T
leret:LL EE RR SCH
lunden:LL UU N SCH N
mannen:M AA N SCH N
me:M EE
meiner:M EI N SCH RR
mi:M IY
mosagrå:M OO S AA G RR OA
nordmannen:N OO RR M AA N SCH N
oppå:AO P OA
overs:OO V SCH RR S
par:P AA RR
per:P AE RR
raltura:RR AA LL T UU RR AA
riltu:RR IH LL T UU
rudningen:RR UU D N IH NG SCH N
rydja:RR YY D Y AA
sat:S AA T
seile:S EI LL SCH
sitt:S IH T
sjølv:SH OE LL V
sjølve:SH OE LL V SCH
skaut:S K AU T
skiljes:SH IH LL Y SCH S
skinnet:SH IH N SCH
sko:S K OO
spelmann:S P EH LL M AA N
spente:S P EH N T SCH
spilte:S P IH LL T SCH
stein:S T EI N
steinute:S T EI N UU T SCH
såg:S OA G
tenkte:T EH NG K T SCH
tolv:T AO LL V
trygt:T RR YY K T
tuftene:T UU F T SCH N SCH
tårer:T OA RR SCH RR
vedaskog:V EE D AA S K OO G
vennen:V EH N SCH N
årer:OA RR SCH RR
bårute:B OA RR UU T SCH
fisk:F IH S K
kavet:K AA V SCH
leggja:LL EH G Y AA
leikade:LL EI K AA D SCH
leiken:LL EI K SCH N
ruskut:RR UU S K UU T
sjå:SH OA
ville:V IH LL SCH
shenandoah:SH EH N AA N D OO
missouri:M IH S UU RR IY
johnny:JH AO N IY
avskjedsglass:AA V SH EH T S G LL AA S
kapteinen:K AA P T EI N SCH N
pakker:P AA K SCH RR
sekken:S EH K SCH N
hyre:HH YY RR SCH
lønnen:LL OE N SCH N
bølge:B OE LL G SCH
krysser:K RR YY S SCH RR
sørger:S OE RR G SCH RR
ønsker:OE N S K SCH RR
reiser:RR EI S SCH RR
rammet:RR AA M SCH T
skade:S K AA D SCH
husker:HH UU S K SCH RR
lenger:LL EH NG SCH RR
lengter:LL EH NG T SCH RR
elva:EH LL V AA
bred:B RR EE
reise:RR EI S SCH
endt:EH N T
still:S T IH LL
vett:V EH T
penger:P EH NG SCH RR
brukt:B RR UU K T
lag:LL AA G
møtt:M OE T
falt:F AA LL T
selv:S EH LL
drar:D RR AA RR
venner:V EH N SCH RR
hard:HH AA RR
henne:HH EH N SCH
sted:S T EE
tidlig:T IY D LL IY
lønn:LL OE N
musha:M AA SH AA
duma:D UU M AA
doo:D UU
da:D AA
kerry:K AE RR IY
farrell:F AA RR EH LL
jenny:Y EH N IY
greensleeves:G RR IY N S LL IY V S
kaptein:K AA P T EI N
pistolen:P IH S T OO LL SCH N
sverd:S V AE RR
ropte:RR OO P T SCH
talte:T AA LL T SCH
vandret:V AA N D RR SCH T
sukket:S UU K SCH T
lovte:LL AO V T SCH
svike:S V IY K SCH
stole:S T OO LL SCH
svik:S V IY K
rommet:RR AO M SCH
blund:B LL UU N
drømte:D RR OE M T SCH
rart:RR AA RR T
tømte:T OE M T SCH
krutt:K RR UU T
fylte:F YY LL T SCH
gevær:G EE V AE RR
sendte:S EH N T SCH
bud:B UU
natta:N AA T AA
vondt:V OO N T
sende:S EH N SCH
stod:S T OO
rede:RR EE D SCH
bad:B AA
våget:V OA G SCH T
troskap:T RR OO S K AA P
fat:F AA T
lommen:LL AO M SCH N
både:B OA D SCH
æ:AE
dæ:D AE
sæ:S AE
e:EE
førr:F OE RR
vårres:V OA RR SCH S
staskar:S T AA S K AA RR
silkefin:S IH LL K SCH F IY N
bruremarsjen:B RR UU RR SCH M AA SH SCH N
kjæresten:KJ AE RR EH S T SCH N
først:F OE SH T
lov:LL OA V
lett:LL EH T
stort:S T OO RR T
lykka:LL YY K AA
skjør:SH OE RR
blomst:B LL AO M S T
blomsten:B LL AO M S T SCH N
visne:V IH S N SCH
knekk:K N EH K
brekk:B RR EH K
lev:LL EE V
rot:RR OO T
kjærligheta:KJ AE RR LL IY HH EE T AA
øyeblikkan:OEY SCH B LL IH K AA N
vant:V AA N T
midt:M IH T
finnes:F IH N SCH S
nærmere:N AE RR M SCH RR SCH
gud:G UU D
synes:S YY N SCH S
trang:T RR AA NG
dog:D AO G
evige:EE V IY G SCH
herre:HH AE RR SCH
lodd:LL AO D
del:D EE LL
tung:T UU NG
gang:G AA NG
amen:AA M EH N
freidig:F RR EI D IY
tør:T OE RR
målet:M OA LL SCH
redd:RR EH D
makt:M AA K T
fadervår:F AA D SCH RR V OA RR
pakt:P AA K T
gyse:G YY S SCH
kjemp:KJ EH M P
kjært:KJ AE RR T
dø:D OE
gjelder:Y EH LL SCH RR
svært:S V AE RR T
heller:HH EH LL SCH RR
`;

let cachedNoDict: Map<string, PhonemeCode[]> | null = null;

export function getNorwegianDictionary(): Map<string, PhonemeCode[]> {
  if (cachedNoDict) return cachedNoDict;
  const map = new Map<string, PhonemeCode[]>();
  const lines = RAW_NO_DICT.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const colon = trimmed.indexOf(':');
    if (colon <= 0) continue;
    const word = trimmed.slice(0, colon).trim().toLowerCase();
    const parts = trimmed.slice(colon + 1).trim().split(/\s+/) as PhonemeCode[];
    if (parts.length > 0) {
      map.set(word, parts);
    }
  }
  cachedNoDict = map;
  return map;
}

/**
 * Rule-based Classical Choral Østnorsk Grapheme-to-Phoneme fallback.
 */
export function norwegianRuleG2P(rawWord: string): PhonemeCode[] {
  const w = rawWord.toLowerCase().replace(/[^a-zæøå]/g, '');
  if (!w) return ['SCH'];

  const out: PhonemeCode[] = [];
  const len = w.length;
  const isVowelChar = (ch: string): boolean => 'aeiouyæøå'.includes(ch);
  const isFrontVowel = (ch: string): boolean => ch === 'i' || ch === 'y' || ch === 'e' || ch === 'ø' || ch === 'æ';

  let i = 0;
  while (i < len) {
    const ch = w[i];
    const next = w[i + 1] ?? '';
    const next2 = w[i + 2] ?? '';
    const rem = w.slice(i);
    const hasPriorVowel = out.some((p) => isVowelPhoneme(p));

    // Unstressed word-final endings (only when a stressed stem vowel precedes)
    if (hasPriorVowel) {
      if (i === len - 3 && rem === 'ene') {
        out.push('SCH', 'N', 'SCH');
        break;
      }
      if (i === len - 2) {
        if (rem === 'et' && len >= 4) {
          out.push('SCH');
          break;
        }
        if (rem === 'en') {
          out.push('SCH', 'N');
          break;
        }
        if (rem === 'er') {
          out.push('SCH', 'RR');
          break;
        }
        if (rem === 'es') {
          out.push('SCH', 'S');
          break;
        }
        if (rem === 'el') {
          out.push('SCH', 'LL');
          break;
        }
      }
      if (i === len - 1 && ch === 'e') {
        out.push('SCH');
        i++;
        continue;
      }
    }

    // Trigraphs & initial consonant clusters
    if (rem.startsWith('skj')) {
      out.push('SH');
      i += 3;
      continue;
    }
    if (rem.startsWith('stj')) {
      out.push('S', 'T', 'Y');
      i += 3;
      continue;
    }
    if (
      (ch === 's' && next === 'j') ||
      (ch === 's' &&
        next === 'k' &&
        (next2 === 'i' ||
          next2 === 'y' ||
          (next2 === 'e' && w[i + 3] === 'i') ||
          (next2 === 'ø' && w[i + 3] === 'y')))
    ) {
      out.push('SH');
      i += 2;
      continue;
    }
    if ((ch === 'k' && next === 'j') || (ch === 't' && next === 'j')) {
      out.push('KJ');
      i += 2;
      continue;
    }
    if (ch === 'k' && (next === 'i' || next === 'y') && (i === 0 || !isVowelChar(w[i - 1]))) {
      out.push('KJ');
      i += 1;
      continue;
    }
    if (
      i === 0 &&
      ch === 'g' &&
      (next === 'i' || next === 'y' || (next === 'e' && next2 === 'i'))
    ) {
      out.push('Y');
      i += 1;
      continue;
    }
    if (ch === 'r' && next === 's') {
      out.push('SH');
      i += 2;
      continue;
    }
    if (i === 0 && (ch === 'g' || ch === 'h' || ch === 'l' || ch === 'd') && next === 'j') {
      out.push('Y');
      i += 2;
      continue;
    }
    if (i === 0 && ch === 'h' && next === 'v') {
      out.push('V');
      i += 2;
      continue;
    }
    if (ch === 'n' && next === 'g') {
      out.push('NG');
      i += 2;
      continue;
    }
    if (ch === 'n' && next === 'k') {
      out.push('NG', 'K');
      i += 2;
      continue;
    }

    // Norwegian diphthongs
    if ((ch === 'e' && next === 'i') || (ch === 'e' && next === 'g' && !isVowelChar(next2) && i > 0)) {
      out.push('EI');
      i += 2;
      continue;
    }
    if ((ch === 'ø' && next === 'y') || (ch === 'ø' && next === 'i')) {
      out.push('OEY');
      i += 2;
      continue;
    }
    if (ch === 'a' && next === 'u') {
      out.push('AU');
      i += 2;
      continue;
    }
    if (ch === 'a' && next === 'i') {
      out.push('AY');
      i += 2;
      continue;
    }

    // Double consonants -> single phoneme
    if (!isVowelChar(ch) && ch === next) {
      i++;
      continue;
    }

    // Long vs short vowel check (short if followed by 2+ consonants)
    const isShort = !isVowelChar(next) && next !== '' && !isVowelChar(next2) && next2 !== '';

    if (ch === 'a') {
      out.push('AA');
    } else if (ch === 'e') {
      if (next === 'r' && (!next2 || !isVowelChar(next2))) {
        out.push('AE');
      } else {
        out.push(isShort ? 'EH' : 'EE');
      }
    } else if (ch === 'i') {
      out.push(isShort ? 'IH' : 'IY');
    } else if (ch === 'o') {
      const isShortM = next === 'm' && next2 === '';
      out.push(isShort || isShortM ? 'AO' : 'OO');
    } else if (ch === 'u') {
      out.push('UU');
    } else if (ch === 'y') {
      out.push('YY');
    } else if (ch === 'æ') {
      out.push('AE');
    } else if (ch === 'ø') {
      out.push('OE');
    } else if (ch === 'å') {
      const isLdNd = (next === 'l' || next === 'n') && next2 === 'd';
      out.push(isShort && !isLdNd ? 'AO' : 'OA');
    } else {
      switch (ch) {
        case 'b': out.push('B'); break;
        case 'c': out.push(isFrontVowel(next) ? 'S' : 'K'); break;
        case 'd':
          // Word-final 'd' after a long vowel or l/n is often silent in choral Østnorsk (fred, god, tid, land, vind, kald)
          if (
            !(
              i === len - 1 &&
              i >= 2 &&
              ((isVowelChar(w[i - 1]) && !isVowelChar(w[i - 2])) ||
                w[i - 1] === 'l' ||
                w[i - 1] === 'n')
            )
          ) {
            out.push('D');
          }
          break;
        case 'f': out.push('F'); break;
        case 'g':
          if (i === len - 1 && i >= 2 && (w[i - 1] === 'i' || w[i - 1] === 'y')) {
            // Silent -ig suffix
          } else {
            out.push('G');
          }
          break;
        case 'h': out.push('HH'); break;
        case 'j': out.push('Y'); break;
        case 'k': out.push('K'); break;
        case 'l': out.push('LL'); break;
        case 'm': out.push('M'); break;
        case 'n': out.push('N'); break;
        case 'p': out.push('P'); break;
        case 'q': out.push('K'); break;
        case 'r': out.push('RR'); break;
        case 's': out.push('S'); break;
        case 't': out.push('T'); break;
        case 'v': out.push('V'); break;
        case 'w': out.push('V'); break;
        case 'x': out.push('K', 'S'); break;
        case 'z': out.push('S'); break;
        default: break;
      }
    }
    i++;
  }

  if (!out.some((p) => isVowelPhoneme(p))) {
    out.push('SCH');
  }
  return out;
}

function appendNorwegianSuffix(stemPh: PhonemeCode[], suffix: PhonemeCode[]): PhonemeCode[] {
  if (suffix[0] === 'SCH' && stemPh[stemPh.length - 1] === 'SCH') {
    return [...stemPh, ...suffix.slice(1)];
  }
  return [...stemPh, ...suffix];
}

export function norwegianWordToPhonemes(
  rawWord: string,
): { phonemes: PhonemeCode[]; source: 'dict' | 'rules' } {
  const cleaned = rawWord.toLowerCase().replace(/^[^a-zæøå']+|[^a-zæøå']+$/g, '');
  if (!cleaned) return { phonemes: ['SCH'], source: 'rules' };

  const dict = getNorwegianDictionary();
  const alphaOnly = cleaned.replace(/'/g, '');
  const direct = dict.get(cleaned) ?? dict.get(alphaOnly);
  if (direct) {
    return { phonemes: [...direct], source: 'dict' };
  }

  if (alphaOnly.endsWith('ene') && alphaOnly.length > 4) {
    const stem = alphaOnly.slice(0, -3);
    const match = dict.get(stem) ?? dict.get(`${stem}e`);
    if (match) return { phonemes: appendNorwegianSuffix(match, ['SCH', 'N', 'SCH']), source: 'dict' };
  }
  if (alphaOnly.endsWith('er') && alphaOnly.length > 3) {
    const stem = alphaOnly.slice(0, -2);
    const match = dict.get(stem) ?? dict.get(`${stem}e`);
    if (match) return { phonemes: appendNorwegianSuffix(match, ['SCH', 'RR']), source: 'dict' };
  }
  if (alphaOnly.endsWith('en') && alphaOnly.length > 3) {
    const stem = alphaOnly.slice(0, -2);
    const match = dict.get(stem) ?? dict.get(`${stem}e`);
    if (match) return { phonemes: appendNorwegianSuffix(match, ['SCH', 'N']), source: 'dict' };
  }
  if (alphaOnly.endsWith('et') && alphaOnly.length > 3) {
    const stem = alphaOnly.slice(0, -2);
    const match = dict.get(stem) ?? dict.get(`${stem}e`);
    if (match) return { phonemes: appendNorwegianSuffix(match, ['SCH']), source: 'dict' };
  }
  if (alphaOnly.endsWith('es') && alphaOnly.length > 3) {
    const stem = alphaOnly.slice(0, -2);
    const match = dict.get(stem) ?? dict.get(`${stem}e`);
    if (match) return { phonemes: appendNorwegianSuffix(match, ['SCH', 'S']), source: 'dict' };
  }
  if (alphaOnly.endsWith('s') && !alphaOnly.endsWith('ss') && alphaOnly.length > 2) {
    const stem = alphaOnly.slice(0, -1);
    const match = dict.get(stem);
    if (match) return { phonemes: [...match, 'S'], source: 'dict' };
  }

  // Compound-word splitting (direct, fuge-s, or fuge-e)
  if (alphaOnly.length >= 6) {
    for (let k = 3; k <= alphaOnly.length - 3; k++) {
      const left = alphaOnly.slice(0, k);
      const leftPh = dict.get(left);
      if (!leftPh) continue;

      const right = alphaOnly.slice(k);
      const rightPh = dict.get(right);
      if (rightPh) {
        return { phonemes: [...leftPh, ...rightPh], source: 'dict' };
      }

      if (alphaOnly[k] === 's' && k + 1 <= alphaOnly.length - 3) {
        const rightS = alphaOnly.slice(k + 1);
        const rightSPh = dict.get(rightS);
        if (rightSPh) {
          return { phonemes: [...leftPh, 'S', ...rightSPh], source: 'dict' };
        }
      }

      if (alphaOnly[k] === 'e' && k + 1 <= alphaOnly.length - 3) {
        const rightE = alphaOnly.slice(k + 1);
        const rightEPh = dict.get(rightE);
        if (rightEPh) {
          return {
            phonemes: [...appendNorwegianSuffix(leftPh, ['SCH']), ...rightEPh],
            source: 'dict',
          };
        }
      }
    }
  }

  return { phonemes: norwegianRuleG2P(alphaOnly), source: 'rules' };
}
