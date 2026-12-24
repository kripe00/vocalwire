import { PhonemeCode } from '../dsp/types';
import { VALID_PHONEMES } from './PhonemeTable';

/**
 * Embedded ARPABET lexicon (~2,150+ common English, choral, poetic, barbershop, and sci-fi words).
 * Stored compactly as "word:P1 P2 ..." lines and parsed lazily into a lookup Map.
 */
const RAW_DICT = `
a:AH
abandon:AH B AE N D AH N
able:EY B AH L
about:AH B AW T
above:AH B AH V
absent:AE B S AH N T
absolute:AE B S AH L UW T
abyss:AH B IH S
accent:AE K S EH N T
accept:AE K S EH P T
access:AE K S EH S
accord:AH K AO R D
across:AH K R AO S
act:AE K T
action:AE K SH AH N
active:AE K T IH V
actor:AE K T ER
actual:AE K CH UW AH L
add:AE D
address:AE D R EH S
adjust:AH JH AH S T
admire:AE D M AY R
admit:AE D M IH T
adore:AH D AO R
adrift:AH D R IH F T
adult:AH D AH L T
advance:AE D V AE N S
advent:AE D V EH N T
advice:AE D V AY S
aerial:EH R IY AH L
aether:IY TH ER
afar:AH F AA R
affair:AH F EH R
affect:AH F EH K T
affirm:AH F ER M
afford:AH F AO R D
afraid:AH F R EY D
after:AE F T ER
again:AH G EH N
against:AH G EH N S T
age:EY JH
agency:EY JH AH N S IY
agent:EY JH AH N T
ago:AH G OW
agree:AH G R IY
ahead:AH HH EH D
aid:EY D
aim:EY M
air:EH R
alarm:AH L AA R M
album:AE L B AH M
alert:AH L ER T
alien:EY L IY AH N
align:AH L AY N
alike:AH L AY K
alive:AH L AY V
all:AO L
allow:AH L AW
ally:AE L AY
almost:AO L M OW S T
alone:AH L OW N
along:AH L AO NG
aloud:AH L AW D
alpha:AE L F AH
already:AO L R EH D IY
also:AO L S OW
altar:AO L T ER
alter:AO L T ER
although:AO L DH OW
alto:AE L T OW
always:AO L W EY Z
am:AE M
amaze:AH M EY Z
amber:AE M B ER
ambient:AE M B IY AH N T
amen:AA M EH N
among:AH M AH NG
amount:AH M AW N T
ample:AE M P AH L
amuse:AH M Y UW Z
ancient:EY N SH AH N T
and:AE N D
angel:EY N JH AH L
anger:AE NG G ER
angle:AE NG G AH L
angry:AE NG G R IY
animal:AE N AH M AH L
ankle:AE NG K AH L
answer:AE N S ER
ant:AE N T
anthem:AE N TH AH M
any:EH N IY
anyone:EH N IY W AH N
anything:EH N IY TH IH NG
anyway:EH N IY W EY
apart:AH P AA R T
apex:EY P EH K S
appeal:AH P IY L
appear:AH P IH R
apple:AE P AH L
apply:AH P L AY
april:EY P R AH L
arc:AA R K
arch:AA R CH
arctic:AA R K T IH K
are:AA R
area:EH R IY AH
arena:ER IY N AH
argue:AA R G Y UW
arise:AH R AY Z
arm:AA R M
armor:AA R M ER
army:AA R M IY
around:AH R AW N D
arrange:ER EY N JH
array:ER EY
arrive:AH R AY V
arrow:EH R OW
art:AA R T
artist:AA R T IH S T
as:AE Z
ascend:AH S EH N D
ash:AE SH
aside:AH S AY D
ask:AE S K
asleep:AH S L IY P
aspect:AE S P EH K T
aspire:AH S P AY R
assert:AH S ER T
assist:AH S IH S T
assume:AH S UW M
assure:AH SH UH R
astral:AE S T R AH L
at:AE T
atlas:AE T L AH S
atom:AE T AH M
atone:AH T OW N
attach:AH T AE CH
attack:AH T AE K
attain:AH T EY N
attempt:AH T EH M P T
attend:AH T EH N D
attic:AE T IH K
attire:AH T AY R
audio:AO D IY OW
august:AO G AH S T
aunt:AE N T
aura:AO R AH
aurora:AO R AO R AH
author:AO TH ER
auto:AO T OW
autumn:AO T AH M
avail:AH V EY L
avenue:AE V AH N UW
avoid:AH V OY D
await:AH W EY T
awake:AH W EY K
awaken:AH W EY K AH N
awakening:AH W EY K AH N IH NG
award:AH W AO R D
aware:AH W EH R
away:AH W EY
awe:AO
awful:AO F AH L
awhile:AH W AY L
axis:AE K S IH S
azure:AE ZH ER
babe:B EY B
baby:B EY B IY
back:B AE K
badge:B AE JH
bad:B AE D
bag:B AE G
bake:B EY K
balance:B AE L AH N S
ball:B AO L
ballad:B AE L AH D
balm:B AA M
band:B AE N D
bang:B AE NG
banish:B AE N IH SH
bank:B AE NG K
banner:B AE N ER
bar:B AA R
barber:B AA R B ER
bare:B EH R
bark:B AA R K
barn:B AA R N
barrel:B EH R AH L
base:B EY S
basic:B EY S IH K
basin:B EY S AH N
basis:B EY S IH S
basket:B AE S K AH T
bass:B EY S
bat:B AE T
bath:B AE TH
bathe:B EY DH
battle:B AE T AH L
bay:B EY
be:B IY
beach:B IY CH
beacon:B IY K AH N
bead:B IY D
beam:B IY M
bean:B IY N
bear:B EH R
beard:B IH R D
beast:B IY S T
beat:B IY T
beauty:B Y UW T IY
became:B IH K EY M
because:B IH K AO Z
become:B IH K AH M
bed:B EH D
bee:B IY
beef:B IY F
been:B IH N
before:B IH F AO R
began:B IH G AE N
begin:B IH G IH N
begun:B IH G AH N
behave:B IH HH EY V
behind:B IH HH AY N D
being:B IY IH NG
belief:B IH L IY F
believe:B IH L IY V
bell:B EH L
belong:B IH L AO NG
below:B IH L OW
belt:B EH L T
bench:B EH N CH
bend:B EH N D
beneath:B IH N IY TH
berry:B EH R IY
beside:B IH S AY D
best:B EH S T
bet:B EH T
better:B EH T ER
between:B IH T W IY N
beyond:B IH Y AA N D
bible:B AY B AH L
bid:B IH D
big:B IH G
bike:B AY K
bill:B IH L
binary:B AY N EH R IY
bind:B AY N D
bird:B ER D
birth:B ER TH
bit:B IH T
bite:B AY T
bitter:B IH T ER
black:B L AE K
blade:B L EY D
blame:B L EY M
blank:B L AE NG K
blast:B L AE S T
blaze:B L EY Z
bleak:B L IY K
bleed:B L IY D
blend:B L EH N D
bless:B L EH S
blew:B L UW
blind:B L AY N D
blink:B L IH NG K
bliss:B L IH S
block:B L AA K
blood:B L AH D
bloom:B L UW M
blossom:B L AA S AH M
blow:B L OW
blue:B L UW
bluff:B L AH F
blush:B L AH SH
board:B AO R D
boat:B OW T
body:B AA D IY
boil:B OY L
bold:B OW L D
bolt:B OW L T
bond:B AA N D
bone:B OW N
book:B UH K
boom:B UW M
boost:B UW S T
boot:B UW T
border:B AO R D ER
bore:B AO R
born:B AO R N
borrow:B AA R OW
boss:B AO S
both:B OW TH
bottle:B AA T AH L
bottom:B AA T AH M
bough:B AW
bought:B AO T
bound:B AW N D
bow:B AW
bowl:B OW L
box:B AA K S
boy:B OY
brace:B R EY S
brain:B R EY N
brake:B R EY K
branch:B R AE N CH
brand:B R AE N D
brass:B R AE S
brave:B R EY V
bread:B R EH D
break:B R EY K
breath:B R EH TH
breathe:B R IY DH
breed:B R IY D
breeze:B R IY Z
brew:B R UW
brick:B R IH K
bride:B R AY D
bridge:B R IH JH
brief:B R IY F
bright:B R AY T
brim:B R IH M
bring:B R IH NG
brink:B R IH NG K
broad:B R AO D
broke:B R OW K
broken:B R OW K AH N
bronze:B R AA N Z
brook:B R UH K
broom:B R UW M
brother:B R AH DH ER
brought:B R AO T
brow:B R AW
brown:B R AW N
brush:B R AH SH
bubble:B AH B AH L
buck:B AH K
bucket:B AH K AH T
bud:B AH D
budget:B AH JH AH T
build:B IH L D
built:B IH L T
bulb:B AH L B
bulk:B AH L K
bull:B UH L
bullet:B UH L AH T
bump:B AH M P
bunch:B AH N CH
bundle:B AH N D AH L
burden:B ER D AH N
burn:B ER N
burst:B ER S T
bury:B EH R IY
bus:B AH S
bush:B UH SH
busy:B IH Z IY
but:B AH T
butter:B AH T ER
button:B AH T AH N
buy:B AY
buzz:B AH Z
by:B AY
cabin:K AE B AH N
cable:K EY B AH L
cadence:K EY D AH N S
cage:K EY JH
cake:K EY K
call:K AO L
calm:K AA M
came:K EY M
camel:K AE M AH L
camera:K AE M ER AH
camp:K AE M P
can:K AE N
canal:K AH N AE L
cancel:K AE N S AH L
candle:K AE N D AH L
candy:K AE N D IY
cane:K EY N
cannon:K AE N AH N
canon:K AE N AH N
canyon:K AE N Y AH N
cap:K AE P
cape:K EY P
capital:K AE P AH T AH L
captain:K AE P T AH N
capture:K AE P CH ER
car:K AA R
carbon:K AA R B AH N
card:K AA R D
care:K EH R
career:K ER IH R
cargo:K AA R G OW
carol:K EH R AH L
carpet:K AA R P AH T
carry:K EH R IY
cart:K AA R T
carve:K AA R V
case:K EY S
cash:K AE SH
cast:K AE S T
castle:K AE S AH L
cat:K AE T
catch:K AE CH
cattle:K AE T AH L
caught:K AO T
cause:K AO Z
cave:K EY V
cease:S IY S
cedar:S IY D ER
ceiling:S IY L IH NG
cell:S EH L
cement:S AH M EH N T
center:S EH N T ER
central:S EH N T R AH L
century:S EH N CH ER IY
certain:S ER T AH N
chain:CH EY N
chair:CH EH R
chalk:CH AO K
chamber:CH EY M B ER
chance:CH AE N S
change:CH EY N JH
channel:CH AE N AH L
chant:CH AE N T
chaos:K EY AA S
chapel:CH AE P AH L
chapter:CH AE P T ER
charge:CH AA R JH
charm:CH AA R M
chart:CH AA R T
chase:CH EY S
chat:CH AE T
cheap:CH IY P
check:CH EH K
cheek:CH IY K
cheer:CH IH R
cheese:CH IY Z
chest:CH EH S T
chief:CH IY F
child:CH AY L D
children:CH IH L D R AH N
chill:CH IH L
chime:CH AY M
chimera:K AY M IH R AH
chin:CH IH N
china:CH AY N AH
chip:CH IH P
choir:K W AY R
choose:CH UW Z
chop:CH AA P
chord:K AO R D
chorus:K AO R AH S
chose:CH OW Z
chosen:CH OW Z AH N
chrome:K R OW M
chronic:K R AA N IH K
church:CH ER CH
cinder:S IH N D ER
circle:S ER K AH L
circuit:S ER K AH T
city:S IH T IY
civil:S IH V AH L
claim:K L EY M
clam:K L AE M
clang:K L AE NG
clap:K L AE P
clash:K L AE SH
clasp:K L AE S P
class:K L AE S
classic:K L AE S IH K
clay:K L EY
clean:K L IY N
clear:K L IH R
clerk:K L ER K
click:K L IH K
cliff:K L IH F
climb:K L AY M
cling:K L IH NG
clinic:K L IH N IH K
clip:K L IH P
cloak:K L OW K
clock:K L AA K
close:K L OW Z
closet:K L AA Z AH T
cloth:K L AO TH
cloud:K L AW D
clown:K L AW N
club:K L AH B
clue:K L UW
cluster:K L AH S T ER
coach:K OW CH
coal:K OW L
coast:K OW S T
coat:K OW T
code:K OW D
coffee:K AO F IY
coil:K OY L
coin:K OY N
cold:K OW L D
collar:K AA L ER
collect:K AH L EH K T
college:K AA L IH JH
color:K AH L ER
column:K AA L AH M
comb:K OW M
combat:K AA M B AE T
combine:K AH M B AY N
come:K AH M
comet:K AA M AH T
comfort:K AH M F ER T
command:K AH M AE N D
comment:K AA M EH N T
commit:K AH M IH T
common:K AA M AH N
compass:K AH M P AH S
compel:K AH M P EH L
compile:K AH M P AY L
complex:K AA M P L EH K S
compose:K AH M P OW Z
compute:K AH M P Y UW T
conceal:K AH N S IY L
concept:K AA N S EH P T
concern:K AH N S ER N
concert:K AA N S ER T
condemn:K AH N D EH M
conduct:K AA N D AH K T
cone:K OW N
confess:K AH N F EH S
confirm:K AH N F ER M
connect:K AH N EH K T
conquer:K AA NG K ER
consent:K AH N S EH N T
console:K AH N S OW L
constellation:K AA N S T AH L EY SH AH N
contact:K AA N T AE K T
contain:K AH N T EY N
content:K AA N T EH N T
contest:K AA N T EH S T
context:K AA N T EH K S T
control:K AH N T R OW L
convert:K AH N V ER T
cook:K UH K
cool:K UW L
copper:K AA P ER
copy:K AA P IY
coral:K AO R AH L
cord:K AO R D
core:K AO R
corn:K AO R N
corner:K AO R N ER
corona:K ER OW N AH
correct:K ER EH K T
cosmic:K AA Z M IH K
cosmos:K AA Z M OW S
cost:K AO S T
cotton:K AA T AH N
couch:K AW CH
could:K UH D
count:K AW N T
counter:K AW N T ER
country:K AH N T R IY
couple:K AH P AH L
courage:K ER IH JH
course:K AO R S
court:K AO R T
cousin:K AH Z AH N
cover:K AH V ER
cow:K AW
crack:K R AE K
cradle:K R EY D AH L
craft:K R AE F T
crash:K R AE SH
crate:K R EY T
crawl:K R AO L
crazy:K R EY Z IY
creak:K R IY K
cream:K R IY M
create:K R IY EY T
credit:K R EH D AH T
creek:K R IY K
creep:K R IY P
crest:K R EH S T
crew:K R UW
cried:K R AY D
crime:K R AY M
crimson:K R IH M Z AH N
crisp:K R IH S P
critic:K R IH T IH K
cross:K R AO S
crow:K R OW
crowd:K R AW D
crown:K R AW N
crucial:K R UW SH AH L
crude:K R UW D
cruel:K R UW AH L
cruise:K R UW Z
crumble:K R AH M B AH L
crush:K R AH SH
crust:K R AH S T
cry:K R AY
crystal:K R IH S T AH L
cube:K Y UW B
cup:K AH P
curb:K ER B
cure:K Y UH R
curious:K Y UH R IY AH S
curl:K ER L
current:K ER AH N T
curse:K ER S
curtain:K ER T AH N
curve:K ER V
custom:K AH S T AH M
cut:K AH T
cyber:S AY B ER
cycle:S AY K AH L
dad:D AE D
daily:D EY L IY
daisy:D EY Z IY
damage:D AE M IH JH
damp:D AE M P
dance:D AE N S
danger:D EY N JH ER
dare:D EH R
dark:D AA R K
darling:D AA R L IH NG
dart:D AA R T
dash:D AE SH
data:D EY T AH
date:D EY T
daughter:D AO T ER
dawn:D AO N
day:D EY
daylight:D EY L AY T
dead:D EH D
deal:D IY L
dear:D IH R
death:D EH TH
debate:D IH B EY T
debt:D EH T
decade:D EH K EY D
decay:D IH K EY
decide:D IH S AY D
deck:D EH K
declare:D IH K L EH R
decline:D IH K L AY N
deep:D IY P
deer:D IH R
defeat:D IH F IY T
defend:D IH F EH N D
define:D IH F AY N
degree:D IH G R IY
delay:D IH L EY
delete:D IH L IY T
delight:D IH L AY T
deliver:D IH L IH V ER
delta:D EH L T AH
demand:D IH M AE N D
demon:D IY M AH N
den:D EH N
dense:D EH N S
deny:D IH N AY
depart:D IH P AA R T
depend:D IH P EH N D
depth:D EH P TH
derive:D ER AY V
descend:D IH S EH N D
desert:D EH Z ER T
design:D IH Z AY N
desire:D IH Z AY R
desk:D EH S K
despair:D IH S P EH R
destiny:D EH S T AH N IY
destroy:D IH S T R OY
detail:D IH T EY L
detect:D IH T EH K T
device:D IH V AY S
devil:D EH V AH L
devote:D IH V OW T
dew:D UW
dial:D AY AH L
diamond:D AY M AH N D
diary:D AY ER IY
dice:D AY S
did:D IH D
die:D AY
differ:D IH F ER
dig:D IH G
digital:D IH JH AH T AH L
dim:D IH M
dime:D AY M
dine:D AY N
dinner:D IH N ER
dip:D IH P
direct:D ER EH K T
dirt:D ER T
disc:D IH S K
discover:D IH S K AH V ER
dish:D IH SH
disk:D IH S K
dismiss:D IH S M IH S
display:D IH S P L EY
distant:D IH S T AH N T
ditch:D IH CH
dive:D AY V
divide:D IH V AY D
divine:D IH V AY N
do:D UW
dock:D AA K
doctor:D AA K T ER
dodge:D AA JH
does:D AH Z
dog:D AO G
doll:D AA L
dollar:D AA L ER
domain:D OW M EY N
dome:D OW M
done:D AH N
door:D AO R
dose:D OW S
dot:D AA T
double:D AH B AH L
doubt:D AW T
dough:D OW
dove:D AH V
down:D AW N
dozen:D AH Z AH N
draft:D R AE F T
drag:D R AE G
dragon:D R AE G AH N
drain:D R EY N
drama:D R AA M AH
drank:D R AE NG K
draw:D R AO
drawn:D R AO N
dread:D R EH D
dream:D R IY M
dress:D R EH S
drew:D R UW
drift:D R IH F T
drill:D R IH L
drink:D R IH NG K
drip:D R IH P
drive:D R AY V
driven:D R IH V AH N
drop:D R AA P
drove:D R OW V
drown:D R AW N
drum:D R AH M
dry:D R AY
dual:D UW AH L
duck:D AH K
due:D UW
duet:D UW EH T
duke:D UW K
dull:D AH L
dumb:D AH M
dump:D AH M P
dune:D UW N
dusk:D AH S K
dust:D AH S T
duty:D UW T IY
dwell:D W EH L
dying:D AY IH NG
dynamic:D AY N AE M IH K
each:IY CH
eager:IY G ER
eagle:IY G AH L
ear:IH R
early:ER L IY
earn:ER N
earth:ER TH
ease:IY Z
east:IY S T
easy:IY Z IY
eat:IY T
echo:EH K OW
eclipse:IH K L IH P S
edge:EH JH
edit:EH D AH T
effect:IH F EH K T
effort:EH F ER T
egg:EH G
eight:EY T
either:IY DH ER
elbow:EH L B OW
elder:EH L D ER
elect:IH L EH K T
electric:IH L EH K T R IH K
element:EH L AH M AH N T
elevate:EH L AH V EY T
eleven:IH L EH V AH N
else:EH L S
ember:EH M B ER
embrace:EH M B R EY S
emerge:IH M ER JH
emit:IH M IH T
emotion:IH M OW SH AH N
empire:EH M P AY R
employ:EH M P L OY
empty:EH M P T IY
enable:EH N EY B AH L
enchant:EH N CH AE N T
end:EH N D
endless:EH N D L AH S
endure:EH N D UH R
enemy:EH N AH M IY
energy:EH N ER JH IY
engage:EH N G EY JH
engine:EH N JH AH N
enjoy:EH N JH OY
enough:IH N AH F
enter:EH N T ER
entire:EH N T AY R
entry:EH N T R IY
envy:EH N V IY
epic:EH P IH K
equal:IY K W AH L
equip:IH K W IH P
era:IH R AH
erase:IH R EY S
erect:IH R EH K T
error:EH R ER
escape:IH S K EY P
essay:EH S EY
essence:EH S AH N S
estate:AH S T EY T
eternal:IH T ER N AH L
ether:IY TH ER
even:IY V AH N
evening:IY V N IH NG
event:IH V EH N T
ever:EH V ER
every:EH V ER IY
evil:IY V AH L
evoke:IH V OW K
evolve:IH V AA L V
exact:IH G Z AE K T
exam:IH G Z AE M
exceed:IH K S IY D
excel:IH K S EH L
except:IH K S EH P T
excess:EH K S EH S
excite:IH K S AY T
exclude:IH K S K L UW D
excuse:IH K S K Y UW Z
execute:EH K S AH K Y UW T
exhale:EH K S HH EY L
exist:IH G Z IH S T
exit:EH G Z IH T
expand:IH K S P AE N D
expect:IH K S P EH K T
expert:EH K S P ER T
expire:IH K S P AY R
explain:IH K S P L EY N
explore:IH K S P L AO R
export:EH K S P AO R T
expose:IH K S P OW Z
express:IH K S P R EH S
extend:IH K S T EH N D
extra:EH K S T R AH
eye:AY
eyes:AY Z
fable:F EY B AH L
face:F EY S
fact:F AE K T
factor:F AE K T ER
fade:F EY D
fading:F EY D IH NG
fail:F EY L
faint:F EY N T
fair:F EH R
fairy:F EH R IY
faith:F EY TH
fake:F EY K
fall:F AO L
fallen:F AO L AH N
false:F AO L S
fame:F EY M
family:F AE M AH L IY
famous:F EY M AH S
fan:F AE N
fancy:F AE N S IY
far:F AA R
fare:F EH R
farm:F AA R M
fast:F AE S T
fasten:F AE S AH N
fat:F AE T
fatal:F EY T AH L
fate:F EY T
father:F AA DH ER
fault:F AO L T
favor:F EY V ER
fear:F IH R
feast:F IY S T
feather:F EH DH ER
feature:F IY CH ER
fed:F EH D
feed:F IY D
feel:F IY L
feet:F IY T
fell:F EH L
fellow:F EH L OW
felt:F EH L T
female:F IY M EY L
fence:F EH N S
fern:F ER N
ferry:F EH R IY
festival:F EH S T AH V AH L
fetch:F EH CH
fever:F IY V ER
few:F Y UW
fiber:F AY B ER
fiction:F IH K SH AH N
field:F IY L D
fierce:F IH R S
fifteen:F IH F T IY N
fifth:F IH F TH
fifty:F IH F T IY
fight:F AY T
figure:F IH G Y ER
file:F AY L
fill:F IH L
film:F IH L M
filter:F IH L T ER
final:F AY N AH L
find:F AY N D
fine:F AY N
finger:F IH NG G ER
finish:F IH N IH SH
fire:F AY R
firm:F ER M
first:F ER S T
fish:F IH SH
fist:F IH S T
fit:F IH T
five:F AY V
fix:F IH K S
flag:F L AE G
flame:F L EY M
flash:F L AE SH
flat:F L AE T
flavor:F L EY V ER
flaw:F L AO
flee:F L IY
fleet:F L IY T
flesh:F L EH SH
flew:F L UW
flex:F L EH K S
flight:F L AY T
fling:F L IH NG
flip:F L IH P
float:F L OW T
flock:F L AA K
flood:F L AH D
floor:F L AO R
flora:F L AO R AH
flour:F L AW R
flow:F L OW
flower:F L AW ER
fluid:F L UW AH D
flush:F L AH SH
flute:F L UW T
flux:F L AH K S
fly:F L AY
foam:F OW M
focus:F OW K AH S
fog:F AO G
fold:F OW L D
folk:F OW K
follow:F AA L OW
fond:F AA N D
food:F UW D
fool:F UW L
foot:F UH T
for:F AO R
force:F AO R S
ford:F AO R D
forest:F AO R AH S T
forever:F ER EH V ER
forge:F AO R JH
forget:F ER G EH T
forgive:F ER G IH V
fork:F AO R K
form:F AO R M
formal:F AO R M AH L
formant:F AO R M AH N T
former:F AO R M ER
fort:F AO R T
forth:F AO R TH
fortune:F AO R CH AH N
forty:F AO R T IY
forward:F AO R W ER D
fossil:F AA S AH L
foster:F AO S T ER
fought:F AO T
found:F AW N D
fountain:F AW N T AH N
four:F AO R
fourth:F AO R TH
fox:F AA K S
fraction:F R AE K SH AH N
frame:F R EY M
frank:F R AE NG K
free:F R IY
freedom:F R IY D AH M
freeze:F R IY Z
freight:F R EY T
fresh:F R EH SH
friend:F R EH N D
fright:F R AY T
frog:F R AO G
from:F R AH M
front:F R AH N T
frost:F R AO S T
frown:F R AW N
froze:F R OW Z
frozen:F R OW Z AH N
fruit:F R UW T
fry:F R AY
fuel:F Y UW AH L
full:F UH L
fun:F AH N
function:F AH NG K SH AH N
fund:F AH N D
funny:F AH N IY
fur:F ER
furious:F Y UH R IY AH S
furnace:F ER N AH S
further:F ER DH ER
fury:F Y UH R IY
fuse:F Y UW Z
fusion:F Y UW ZH AH N
future:F Y UW CH ER
gain:G EY N
galaxy:G AE L AH K S IY
gale:G EY L
gallery:G AE L ER IY
game:G EY M
gamma:G AE M AH
gang:G AE NG
gap:G AE P
garage:G ER AA ZH
garden:G AA R D AH N
garlic:G AA R L IH K
garment:G AA R M AH N T
gas:G AE S
gate:G EY T
gather:G AE DH ER
gauge:G EY JH
gave:G EY V
gaze:G EY Z
gear:G IH R
gem:JH EH M
general:JH EH N ER AH L
gentle:JH EH N T AH L
genuine:JH EH N Y UW AH N
gesture:JH EH S CH ER
get:G EH T
ghost:G OW S T
giant:JH AY AH N T
gift:G IH F T
giggle:G IH G AH L
gild:G IH L D
girl:G ER L
give:G IH V
given:G IH V AH N
glad:G L AE D
glade:G L EY D
glance:G L AE N S
glare:G L EH R
glass:G L AE S
gleam:G L IY M
glide:G L AY D
glimmer:G L IH M ER
glimpse:G L IH M P S
glint:G L IH N T
glisten:G L IH S AH N
globe:G L OW B
gloom:G L UW M
glory:G L AO R IY
gloss:G L AO S
glove:G L AH V
glow:G L OW
glue:G L UW
go:G OW
goal:G OW L
goat:G OW T
god:G AA D
gold:G OW L D
golden:G OW L D AH N
gone:G AO N
good:G UH D
goodbye:G UH D B AY
goose:G UW S
gorge:G AO R JH
gospel:G AA S P AH L
got:G AA T
govern:G AH V ER N
grab:G R AE B
grace:G R EY S
grade:G R EY D
grain:G R EY N
grand:G R AE N D
grant:G R AE N T
grape:G R EY P
graph:G R AE F
grasp:G R AE S P
grass:G R AE S
grateful:G R EY T F AH L
grave:G R EY V
gravity:G R AE V AH T IY
gray:G R EY
graze:G R EY Z
great:G R EY T
greed:G R IY D
green:G R IY N
greet:G R IY T
grew:G R UW
grid:G R IH D
grief:G R IY F
grill:G R IH L
grim:G R IH M
grin:G R IH N
grind:G R AY N D
grip:G R IH P
grit:G R IH T
groan:G R OW N
groove:G R UW V
ground:G R AW N D
group:G R UW P
grove:G R OW V
grow:G R OW
grown:G R OW N
growth:G R OW TH
guard:G AA R D
guess:G EH S
guest:G EH S T
guide:G AY D
guild:G IH L D
guilt:G IH L T
guitar:G IH T AA R
gulf:G AH L F
gull:G AH L
gum:G AH M
gun:G AH N
gust:G AH S T
gut:G AH T
guy:G AY
gym:JH IH M
habit:HH AE B AH T
had:HH AE D
hail:HH EY L
hair:HH EH R
half:HH AE F
hall:HH AO L
hallelujah:HH AE L AH L UW Y AH
halo:HH EY L OW
halt:HH AO L T
hammer:HH AE M ER
hand:HH AE N D
handle:HH AE N D AH L
hang:HH AE NG
happen:HH AE P AH N
happy:HH AE P IY
harbor:HH AA R B ER
hard:HH AA R D
harm:HH AA R M
harmony:HH AA R M AH N IY
harp:HH AA R P
harvest:HH AA R V AH S T
has:HH AE Z
haste:HH EY S T
hat:HH AE T
hatch:HH AE CH
hate:HH EY T
haul:HH AO L
haunt:HH AO N T
have:HH AE V
haven:HH EY V AH N
hawk:HH AO K
hay:HH EY
haze:HH EY Z
he:HH IY
head:HH EH D
heal:HH IY L
health:HH EH L TH
heap:HH IY P
hear:HH IH R
heard:HH ER D
heart:HH AA R T
hearth:HH AA R TH
heat:HH IY T
heaven:HH EH V AH N
heavy:HH EH V IY
hedge:HH EH JH
heed:HH IY D
heel:HH IY L
height:HH AY T
heir:EH R
held:HH EH L D
helix:HH IY L IH K S
hell:HH EH L
hello:HH EH L OW
helm:HH EH L M
help:HH EH L P
hem:HH EH M
hence:HH EH N S
her:HH ER
herb:ER B
herd:HH ER D
here:HH IH R
hero:HH IH R OW
hers:HH ER Z
herself:HH ER S EH L F
hid:HH IH D
hidden:HH IH D AH N
hide:HH AY D
high:HH AY
highway:HH AY W EY
hill:HH IH L
him:HH IH M
himself:HH IH M S EH L F
hint:HH IH N T
hip:HH IH P
hire:HH AY R
his:HH IH Z
history:HH IH S T ER IY
hit:HH IH T
hive:HH AY V
hoard:HH AO R D
hobby:HH AA B IY
hold:HH OW L D
hole:HH OW L
holiday:HH AA L AH D EY
hollow:HH AA L OW
holy:HH OW L IY
home:HH OW M
honest:AA N AH S T
honey:HH AH N IY
honor:AA N ER
hood:HH UH D
hook:HH UH K
hope:HH OW P
horizon:HH ER AY Z AH N
horn:HH AO R N
horror:HH AO R ER
horse:HH AO R S
host:HH OW S T
hot:HH AA T
hotel:HH OW T EH L
hour:AW R
house:HH AW S
hover:HH AH V ER
how:HH AW
however:HH AW EH V ER
howl:HH AW L
hue:HH Y UW
hug:HH AH G
huge:HH Y UW JH
hull:HH AH L
hum:HH AH M
human:HH Y UW M AH N
humble:HH AH M B AH L
humor:HH Y UW M ER
hundred:HH AH N D R AH D
hung:HH AH NG
hunger:HH AH NG G ER
hunt:HH AH N T
hurdle:HH ER D AH L
hurl:HH ER L
hurry:HH ER IY
hurt:HH ER T
hush:HH AH SH
hymn:HH IH M
hyper:HH AY P ER
i:AY
ice:AY S
icon:AY K AA N
idea:AY D IY AH
ideal:AY D IY AH L
idle:AY D AH L
idol:AY D AH L
if:IH F
ignite:IH G N AY T
ignore:IH G N AO R
ill:IH L
image:IH M IH JH
imagine:IH M AE JH AH N
impact:IH M P AE K T
imply:IH M P L AY
import:IH M P AO R T
impose:IH M P OW Z
impress:IH M P R EH S
improve:IH M P R UW V
impulse:IH M P AH L S
in:IH N
inch:IH N CH
income:IH N K AH M
indeed:IH N D IY D
index:IH N D EH K S
indigo:IH N D IH G OW
indoor:IH N D AO R
induce:IH N D UW S
infant:IH N F AH N T
infer:IH N F ER
infinite:IH N F AH N AH T
inform:IH N F AO R M
inhale:IH N HH EY L
inherit:IH N HH EH R AH T
initial:IH N IH SH AH L
ink:IH NG K
inland:IH N L AH N D
inner:IH N ER
innocent:IH N AH S AH N T
input:IH N P UH T
inquire:IH N K W AY R
insect:IH N S EH K T
insert:IH N S ER T
inside:IH N S AY D
insight:IH N S AY T
insist:IH N S IH S T
inspect:IH N S P EH K T
inspire:IH N S P AY R
install:IH N S T AO L
instant:IH N S T AH N T
instead:IH N S T EH D
instinct:IH N S T IH NG K T
instruct:IH N S T R AH K T
insult:IH N S AH L T
intact:IH N T AE K T
intend:IH N T EH N D
intense:IH N T EH N S
intent:IH N T EH N T
interest:IH N T R AH S T
into:IH N T UW
invade:IH N V EY D
invent:IH N V EH N T
invest:IH N V EH S T
invite:IH N V AY T
invoke:IH N V OW K
inward:IH N W ER D
ion:AY AA N
iron:AY ER N
is:IH Z
island:AY L AH N D
isle:AY L
issue:IH SH UW
it:IH T
item:AY T AH M
its:IH T S
itself:IH T S EH L F
ivory:AY V ER IY
jacket:JH AE K AH T
jade:JH EY D
jag:JH AE G
jail:JH EY L
jam:JH AE M
jar:JH AA R
jaw:JH AO
jazz:JH AE Z
jealous:JH EH L AH S
jeans:JH IY N Z
jelly:JH EH L IY
jest:JH EH S T
jet:JH EH T
jewel:JH UW AH L
job:JH AA B
join:JH OY N
joint:JH OY N T
joke:JH OW K
jolly:JH AA L IY
jolt:JH OW L T
journal:JH ER N AH L
journey:JH ER N IY
joy:JH OY
joyful:JH OY F AH L
judge:JH AH JH
juice:JH UW S
jump:JH AH M P
june:JH UW N
jungle:JH AH NG G AH L
junior:JH UW N Y ER
junk:JH AH NG K
jury:JH UH R IY
just:JH AH S T
justice:JH AH S T AH S
keen:K IY N
keep:K IY P
kelp:K EH L P
kept:K EH P T
kernel:K ER N AH L
kettle:K EH T AH L
key:K IY
kick:K IH K
kid:K IH D
kill:K IH L
kiln:K IH L N
kind:K AY N D
king:K IH NG
kingdom:K IH NG D AH M
kiss:K IH S
kit:K IH T
kitchen:K IH CH AH N
kite:K AY T
kitten:K IH T AH N
knee:N IY
kneel:N IY L
knew:N UW
knife:N AY F
knight:N AY T
knit:N IH T
knob:N AA B
knock:N AA K
knot:N AA T
know:N OW
known:N OW N
label:L EY B AH L
labor:L EY B ER
lace:L EY S
lack:L AE K
ladder:L AE D ER
lady:L EY D IY
lag:L AE G
laid:L EY D
lake:L EY K
lamb:L AE M
lame:L EY M
lamp:L AE M P
land:L AE N D
lane:L EY N
language:L AE NG G W AH JH
lantern:L AE N T ER N
lap:L AE P
large:L AA R JH
lark:L AA R K
laser:L EY Z ER
last:L AE S T
late:L EY T
later:L EY T ER
latest:L EY T AH S T
latter:L AE T ER
laugh:L AE F
launch:L AO N CH
lava:L AA V AH
law:L AO
lawn:L AO N
layer:L EY ER
lazy:L EY Z IY
lead:L IY D
leader:L IY D ER
leaf:L IY F
league:L IY G
leak:L IY K
lean:L IY N
leap:L IY P
learn:L ER N
lease:L IY S
least:L IY S T
leather:L EH DH ER
leave:L IY V
lecture:L EH K CH ER
led:L EH D
ledge:L EH JH
left:L EH F T
leg:L EH G
legacy:L EH G AH S IY
legend:L EH JH AH N D
lemon:L EH M AH N
lend:L EH N D
length:L EH NG K TH
lens:L EH N Z
less:L EH S
lesson:L EH S AH N
let:L EH T
letter:L EH T ER
level:L EH V AH L
lever:L EH V ER
liberty:L IH B ER T IY
library:L AY B R EH R IY
lid:L IH D
lie:L AY
life:L AY F
lift:L IH F T
light:L AY T
like:L AY K
likely:L AY K L IY
lilac:L AY L AE K
lily:L IH L IY
limb:L IH M
lime:L AY M
limit:L IH M AH T
line:L AY N
linear:L IH N IY ER
linen:L IH N AH N
linger:L IH NG G ER
link:L IH NG K
lion:L AY AH N
lip:L IH P
liquid:L IH K W AH D
list:L IH S T
listen:L IH S AH N
lit:L IH T
little:L IH T AH L
live:L IH V
lively:L AY V L IY
liver:L IH V ER
living:L IH V IH NG
load:L OW D
loaf:L OW F
loan:L OW N
local:L OW K AH L
lock:L AA K
lodge:L AA JH
loft:L AO F T
log:L AO G
logic:L AA JH IH K
lone:L OW N
lonely:L OW N L IY
long:L AO NG
look:L UH K
loom:L UW M
loop:L UW P
loose:L UW S
lord:L AO R D
lose:L UW Z
loss:L AO S
lost:L AO S T
lot:L AA T
loud:L AW D
lounge:L AW N JH
love:L AH V
lovely:L AH V L IY
lover:L AH V ER
low:L OW
lower:L OW ER
loyal:L OY AH L
luck:L AH K
lucky:L AH K IY
lull:L AH L
lullaby:L AH L AH B AY
lunar:L UW N ER
lunch:L AH N CH
lung:L AH NG
lure:L UH R
lurk:L ER K
lush:L AH SH
luster:L AH S T ER
lyric:L IH R IH K
machine:M AH SH IY N
mad:M AE D
made:M EY D
magic:M AE JH IH K
magnet:M AE G N AH T
maid:M EY D
mail:M EY L
main:M EY N
major:M EY JH ER
make:M EY K
maker:M EY K ER
male:M EY L
mama:M AA M AH
man:M AE N
manage:M AE N AH JH
mane:M EY N
manner:M AE N ER
mantle:M AE N T AH L
manual:M AE N Y UW AH L
many:M EH N IY
map:M AE P
maple:M EY P AH L
marble:M AA R B AH L
march:M AA R CH
margin:M AA R JH AH N
mark:M AA R K
market:M AA R K AH T
marry:M EH R IY
marsh:M AA R SH
marvel:M AA R V AH L
mask:M AE S K
mass:M AE S
master:M AE S T ER
match:M AE CH
mate:M EY T
matrix:M EY T R IH K S
matter:M AE T ER
mature:M AH CH UH R
may:M EY
maybe:M EY B IY
mayor:M EY ER
maze:M EY Z
me:M IY
meadow:M EH D OW
meal:M IY L
mean:M IY N
measure:M EH ZH ER
meat:M IY T
medal:M EH D AH L
media:M IY D IY AH
medium:M IY D IY AH M
meet:M IY T
melody:M EH L AH D IY
melt:M EH L T
member:M EH M B ER
memory:M EH M ER IY
men:M EH N
mend:M EH N D
mental:M EH N T AH L
mention:M EH N SH AH N
menu:M EH N Y UW
mercy:M ER S IY
mere:M IH R
merge:M ER JH
merit:M EH R AH T
merry:M EH R IY
mesh:M EH SH
mess:M EH S
message:M EH S AH JH
metal:M EH T AH L
meteor:M IY T IY ER
meter:M IY T ER
method:M EH TH AH D
middle:M IH D AH L
midnight:M IH D N AY T
midst:M IH D S T
might:M AY T
mighty:M AY T IY
mild:M AY L D
mile:M AY L
milk:M IH L K
mill:M IH L
million:M IH L Y AH N
mind:M AY N D
mine:M AY N
mineral:M IH N ER AH L
minor:M AY N ER
mint:M IH N T
minus:M AY N AH S
minute:M IH N AH T
miracle:M IH R AH K AH L
mirror:M IH R ER
mirth:M ER TH
miss:M IH S
mist:M IH S T
mistake:M IH S T EY K
mix:M IH K S
moan:M OW N
mobile:M OW B AH L
mock:M AA K
mode:M OW D
model:M AA D AH L
modern:M AA D ER N
modest:M AA D AH S T
moist:M OY S T
moment:M OW M AH N T
monday:M AH N D EY
money:M AH N IY
monitor:M AA N AH T ER
monk:M AH NG K
monkey:M AH NG K IY
month:M AH N TH
mood:M UW D
moon:M UW N
moonlight:M UW N L AY T
moral:M AO R AH L
more:M AO R
morning:M AO R N IH NG
mortal:M AO R T AH L
moss:M AO S
most:M OW S T
mother:M AH DH ER
motion:M OW SH AH N
motive:M OW T IH V
motor:M OW T ER
mount:M AW N T
mountain:M AW N T AH N
mourn:M AO R N
mouse:M AW S
mouth:M AW TH
move:M UW V
movie:M UW V IY
much:M AH CH
mud:M AH D
mug:M AH G
mule:M Y UW L
multiply:M AH L T AH P L AY
mumble:M AH M B AH L
murder:M ER D ER
murmur:M ER M ER
muscle:M AH S AH L
museum:M Y UW Z IY AH M
music:M Y UW Z IH K
must:M AH S T
mute:M Y UW T
mutual:M Y UW CH UW AH L
my:M AY
myself:M AY S EH L F
mystery:M IH S T ER IY
myth:M IH TH
nail:N EY L
name:N EY M
narrow:N EH R OW
nasal:N EY Z AH L
nation:N EY SH AH N
native:N EY T IH V
nature:N EY CH ER
naval:N EY V AH L
navigate:N AE V AH G EY T
near:N IH R
nearly:N IH R L IY
neat:N IY T
nebula:N EH B Y AH L AH
neck:N EH K
need:N IY D
needle:N IY D AH L
neglect:N IH G L EH K T
neither:N IY DH ER
neon:N IY AA N
nerve:N ER V
nest:N EH S T
net:N EH T
neural:N UH R AH L
never:N EH V ER
new:N UW
news:N UW Z
next:N EH K S T
nice:N AY S
night:N AY T
nine:N AY N
no:N OW
noble:N OW B AH L
nod:N AA D
node:N OW D
noise:N OY Z
none:N AH N
noon:N UW N
nor:N AO R
norm:N AO R M
normal:N AO R M AH L
north:N AO R TH
nose:N OW Z
not:N AA T
note:N OW T
nothing:N AH TH IH NG
notice:N OW T AH S
notion:N OW SH AH N
noun:N AW N
nova:N OW V AH
novel:N AA V AH L
now:N AW
nowhere:N OW W EH R
nuclear:N UW K L IY ER
null:N AH L
number:N AH M B ER
nurse:N ER S
nut:N AH T
oak:OW K
oar:AO R
oasis:OW EY S AH S
oath:OW TH
obey:OW B EY
object:AA B JH EH K T
observe:AH B Z ER V
obtain:AH B T EY N
obvious:AA B V IY AH S
ocean:OW SH AH N
octave:AA K T IH V
odd:AA D
odor:OW D ER
of:AH V
off:AO F
offend:AH F EH N D
offer:AO F ER
office:AO F AH S
often:AO F T AH N
oh:OW
oil:OY L
okay:OW K EY
old:OW L D
olive:AA L AH V
omega:OW M EY G AH
omen:OW M AH N
omit:OW M IH T
on:AA N
once:W AH N S
one:W AH N
onion:AH N Y AH N
online:AO N L AY N
only:OW N L IY
onset:AA N S EH T
onto:AA N T UW
open:OW P AH N
opera:AA P ER AH
operate:AA P ER EY T
opinion:AH P IH N Y AH N
oppose:AH P OW Z
optic:AA P T IH K
option:AA P SH AH N
or:AO R
oral:AO R AH L
orange:AO R AH N JH
orbit:AO R B AH T
orchard:AO R CH ER D
order:AO R D ER
organ:AO R G AH N
orient:AO R IY EH N T
origin:AO R AH JH AH N
other:AH DH ER
ought:AO T
our:AW R
ours:AW R Z
out:AW T
outer:AW T ER
output:AW T P UH T
outside:AW T S AY D
oval:OW V AH L
oven:AH V AH N
over:OW V ER
owe:OW
owl:AW L
own:OW N
owner:OW N ER
oxygen:AA K S IH JH AH N
ozone:OW Z OW N
pace:P EY S
pack:P AE K
pad:P AE D
page:P EY JH
paid:P EY D
pain:P EY N
paint:P EY N T
pair:P EH R
palace:P AE L AH S
pale:P EY L
palm:P AA M
pan:P AE N
panel:P AE N AH L
panic:P AE N IH K
paper:P EY P ER
parade:P ER EY D
parcel:P AA R S AH L
pardon:P AA R D AH N
parent:P EH R AH N T
park:P AA R K
part:P AA R T
party:P AA R T IY
pass:P AE S
passage:P AE S AH JH
past:P AE S T
paste:P EY S T
pat:P AE T
patch:P AE CH
path:P AE TH
patient:P EY SH AH N T
patrol:P AH T R OW L
pattern:P AE T ER N
pause:P AO Z
pave:P EY V
paw:P AO
pay:P EY
peace:P IY S
peak:P IY K
pearl:P ER L
peasant:P EH Z AH N T
pedal:P EH D AH L
peek:P IY K
peel:P IY L
peer:P IH R
pen:P EH N
pencil:P EH N S AH L
penny:P EH N IY
people:P IY P AH L
pepper:P EH P ER
per:P ER
percent:P ER S EH N T
perfect:P ER F IH K T
perform:P ER F AO R M
perhaps:P ER HH AE P S
period:P IH R IY AH D
perish:P EH R IH SH
permit:P ER M IH T
person:P ER S AH N
petal:P EH T AH L
pet:P EH T
phantom:F AE N T AH M
phase:F EY Z
phone:F OW N
phoneme:F OW N IY M
photo:F OW T OW
phrase:F R EY Z
physics:F IH Z IH K S
piano:P IY AE N OW
pick:P IH K
picture:P IH K CH ER
pie:P AY
piece:P IY S
pierce:P IH R S
pig:P IH G
pike:P AY K
pile:P AY L
pill:P IH L
pillar:P IH L ER
pillow:P IH L OW
pilot:P AY L AH T
pin:P IH N
pinch:P IH N CH
pine:P AY N
pink:P IH NG K
pint:P AY N T
pioneer:P AY AH N IH R
pipe:P AY P
pistol:P IH S T AH L
pit:P IH T
pitch:P IH CH
pity:P IH T IY
pixel:P IH K S AH L
place:P L EY S
plague:P L EY G
plain:P L EY N
plan:P L AE N
plane:P L EY N
planet:P L AE N AH T
plank:P L AE NG K
plant:P L AE N T
plasma:P L AE Z M AH
plate:P L EY T
platform:P L AE T F AO R M
play:P L EY
player:P L EY ER
plea:P L IY
plead:P L IY D
please:P L IY Z
pleasure:P L EH ZH ER
pledge:P L EH JH
plenty:P L EH N T IY
plot:P L AA T
plow:P L AW
pluck:P L AH K
plug:P L AH G
plum:P L AH M
plume:P L UW M
plunge:P L AH N JH
plus:P L AH S
pocket:P AA K AH T
poem:P OW AH M
poet:P OW AH T
point:P OY N T
poise:P OY Z
poison:P OY Z AH N
polar:P OW L ER
pole:P OW L
police:P AH L IY S
policy:P AA L AH S IY
polish:P AA L IH SH
polite:P AH L AY T
poll:P OW L
pond:P AA N D
ponder:P AA N D ER
pony:P OW N IY
pool:P UW L
poor:P UH R
pop:P AA P
popular:P AA P Y AH L ER
porch:P AO R CH
port:P AO R T
portal:P AO R T AH L
portion:P AO R SH AH N
pose:P OW Z
position:P AH Z IH SH AH N
possible:P AA S AH B AH L
post:P OW S T
pot:P AA T
potato:P AH T EY T OW
potter:P AA T ER
pouch:P AW CH
pound:P AW N D
pour:P AO R
powder:P AW D ER
power:P AW ER
praise:P R EY Z
pray:P R EY
prayer:P R EH R
preach:P R IY CH
predict:P R IY D IH K T
prefer:P R IH F ER
prepare:P R IY P EH R
present:P R EH Z AH N T
preserve:P R IH Z ER V
press:P R EH S
pressure:P R EH SH ER
pretty:P R IH T IY
prevail:P R IH V EY L
prevent:P R IH V EH N T
price:P R AY S
pride:P R AY D
priest:P R IY S T
primary:P R AY M EH R IY
prime:P R AY M
prince:P R IH N S
print:P R IH N T
prior:P R AY ER
prism:P R IH Z AH M
prison:P R IH Z AH N
private:P R AY V AH T
prize:P R AY Z
problem:P R AA B L AH M
proceed:P R AH S IY D
process:P R AA S EH S
produce:P R AH D UW S
product:P R AA D AH K T
program:P R OW G R AE M
project:P R AA JH EH K T
promise:P R AA M AH S
prompt:P R AA M P T
prone:P R OW N
proof:P R UW F
proper:P R AA P ER
prophet:P R AA F AH T
protect:P R AH T EH K T
protest:P R OW T EH S T
proud:P R AW D
prove:P R UW V
provide:P R AH V AY D
proton:P R OW T AA N
public:P AH B L IH K
publish:P AH B L IH SH
pull:P UH L
pulse:P AH L S
pump:P AH M P
punch:P AH N CH
pupil:P Y UW P AH L
puppy:P AH P IY
pure:P Y UH R
purple:P ER P AH L
purpose:P ER P AH S
purse:P ER S
pursue:P ER S UW
push:P UH SH
put:P UH T
puzzle:P AH Z AH L
quaint:K W EY N T
quake:K W EY K
quality:K W AA L AH T IY
quantum:K W AA N T AH M
quartet:K W AO R T EH T
queen:K W IY N
quell:K W EH L
query:K W IH R IY
quest:K W EH S T
question:K W EH S CH AH N
quick:K W IH K
quiet:K W AY AH T
quilt:K W IH L T
quit:K W IH T
quite:K W AY T
quiver:K W IH V ER
quote:K W OW T
rabbit:R AE B AH T
race:R EY S
rack:R AE K
radar:R EY D AA R
radiant:R EY D IY AH N T
radio:R EY D IY OW
radius:R EY D IY AH S
rage:R EY JH
raid:R EY D
rail:R EY L
rain:R EY N
rainbow:R EY N B OW
raise:R EY Z
rake:R EY K
rally:R AE L IY
ram:R AE M
ran:R AE N
ranch:R AE N CH
random:R AE N D AH M
rang:R AE NG
range:R EY N JH
rank:R AE NG K
rapid:R AE P AH D
rare:R EH R
rat:R AE T
rate:R EY T
rather:R AE DH ER
ratio:R EY SH IY OW
raw:R AO
ray:R EY
reach:R IY CH
react:R IY AE K T
read:R IY D
ready:R EH D IY
real:R IY L
realm:R EH L M
reap:R IY P
rear:R IH R
reason:R IY Z AH N
rebel:R EH B AH L
recall:R IH K AO L
receive:R IH S IY V
recent:R IY S AH N T
record:R EH K ER D
recover:R IH K AH V ER
red:R EH D
reduce:R IH D UW S
reed:R IY D
reef:R IY F
reel:R IY L
refer:R IH F ER
reflect:R IH F L EH K T
reform:R IH F AO R M
refuse:R IH F Y UW Z
regain:R IH G EY N
regard:R IH G AA R D
region:R IY JH AH N
reign:R EY N
reject:R IH JH EH K T
relate:R IH L EY T
relax:R IH L AE K S
release:R IH L IY S
relief:R IH L IY F
rely:R IH L AY
remain:R IH M EY N
remark:R IH M AA R K
remedy:R EH M AH D IY
remember:R IH M EH M B ER
remind:R IH M AY N D
remote:R IH M OW T
remove:R IH M UW V
render:R EH N D ER
renew:R IH N UW
rent:R EH N T
repair:R IH P EH R
repeat:R IH P IY T
replace:R IH P L EY S
reply:R IH P L AY
report:R IH P AO R T
request:R IH K W EH S T
require:R IH K W AY R
rescue:R EH S K Y UW
research:R IY S ER CH
resemble:R IH Z EH M B AH L
reserve:R IH Z ER V
reside:R IH Z AY D
resist:R IH Z IH S T
resolve:R IH Z AA L V
resonant:R EH Z AH N AH N T
resonate:R EH Z AH N EY T
resort:R IH Z AO R T
respect:R IH S P EH K T
respond:R IH S P AA N D
rest:R EH S T
restore:R IH S T AO R
result:R IH Z AH L T
resume:R IH Z UW M
retain:R IH T EY N
retire:R IH T AY R
retreat:R IH T R IY T
return:R IH T ER N
reveal:R IH V IY L
reverb:R IY V ER B
reverse:R IH V ER S
review:R IH V Y UW
revive:R IH V AY V
reward:R IH W AO R D
rhythm:R IH DH AH M
rib:R IH B
ribbon:R IH B AH N
rice:R AY S
rich:R IH CH
rid:R IH D
riddle:R IH D AH L
ride:R AY D
ridge:R IH JH
rifle:R AY F AH L
right:R AY T
rigid:R IH JH AH D
rim:R IH M
ring:R IH NG
rinse:R IH N S
riot:R AY AH T
rip:R IH P
ripe:R AY P
ripple:R IH P AH L
rise:R AY Z
risen:R IH Z AH N
risk:R IH S K
ritual:R IH CH UW AH L
river:R IH V ER
road:R OW D
roam:R OW M
roar:R AO R
roast:R OW S T
rob:R AA B
robe:R OW B
robin:R AA B AH N
robot:R OW B AA T
rock:R AA K
rocket:R AA K AH T
rod:R AA D
rode:R OW D
role:R OW L
roll:R OW L
roman:R OW M AH N
romance:R OW M AE N S
roof:R UW F
room:R UW M
root:R UW T
rope:R OW P
rose:R OW Z
rot:R AA T
rotate:R OW T EY T
rough:R AH F
round:R AW N D
route:R UW T
rover:R OW V ER
row:R OW
royal:R OY AH L
rub:R AH B
rubber:R AH B ER
ruby:R UW B IY
rude:R UW D
rug:R AH G
ruin:R UW AH N
rule:R UW L
ruler:R UW L ER
rumble:R AH M B AH L
rumor:R UW M ER
run:R AH N
rung:R AH NG
rural:R UH R AH L
rush:R AH SH
rust:R AH S T
sacred:S EY K R AH D
sad:S AE D
saddle:S AE D AH L
safe:S EY F
safety:S EY F T IY
saga:S AA G AH
sage:S EY JH
said:S EH D
sail:S EY L
sailor:S EY L ER
saint:S EY N T
sake:S EY K
salad:S AE L AH D
sale:S EY L
salt:S AO L T
salute:S AH L UW T
same:S EY M
sample:S AE M P AH L
sand:S AE N D
sang:S AE NG
sank:S AE NG K
sat:S AE T
satin:S AE T AH N
sauce:S AO S
save:S EY V
saw:S AO
say:S EY
scale:S K EY L
scan:S K AE N
scar:S K AA R
scarce:S K EH R S
scare:S K EH R
scarf:S K AA R F
scarlet:S K AA R L AH T
scatter:S K AE T ER
scene:S IY N
scent:S EH N T
scheme:S K IY M
school:S K UW L
science:S AY AH N S
scope:S K OW P
score:S K AO R
scorn:S K AO R N
scout:S K AW T
scrap:S K R AE P
scream:S K R IY M
screen:S K R IY N
script:S K R IH P T
scroll:S K R OW L
scrub:S K R AH B
sea:S IY
seal:S IY L
seam:S IY M
search:S ER CH
season:S IY Z AH N
seat:S IY T
second:S EH K AH N D
secret:S IY K R AH T
sector:S EH K T ER
secure:S IH K Y UH R
see:S IY
seed:S IY D
seek:S IY K
seem:S IY M
seen:S IY N
segment:S EH G M AH N T
seize:S IY Z
seldom:S EH L D AH M
select:S AH L EH K T
self:S EH L F
sell:S EH L
send:S EH N D
sense:S EH N S
sent:S EH N T
sentence:S EH N T AH N S
serene:S ER IY N
series:S IH R IY Z
serious:S IH R IY AH S
sermon:S ER M AH N
serpent:S ER P AH N T
serve:S ER V
service:S ER V AH S
set:S EH T
settle:S EH T AH L
seven:S EH V AH N
several:S EH V R AH L
severe:S AH V IH R
sew:S OW
shade:SH EY D
shadow:SH AE D OW
shaft:SH AE F T
shake:SH EY K
shall:SH AE L
shallow:SH AE L OW
shame:SH EY M
shape:SH EY P
share:SH EH R
sharp:SH AA R P
shatter:SH AE T ER
shave:SH EY V
she:SH IY
shed:SH EH D
sheen:SH IY N
sheep:SH IY P
sheer:SH IH R
sheet:SH IY T
shelf:SH EH L F
shell:SH EH L
shelter:SH EH L T ER
shepherd:SH EH P ER D
shield:SH IY L D
shift:SH IH F T
shimmer:SH IH M ER
shine:SH AY N
shining:SH AY N IH NG
ship:SH IH P
shirt:SH ER T
shiver:SH IH V ER
shock:SH AA K
shoe:SH UW
shone:SH OW N
shook:SH UH K
shoot:SH UW T
shop:SH AA P
shore:SH AO R
short:SH AO R T
shot:SH AA T
should:SH UH D
shoulder:SH OW L D ER
shout:SH AW T
shove:SH AH V
show:SH OW
shower:SH AW ER
shred:SH R EH D
shriek:SH R IY K
shrine:SH R AY N
shrink:SH R IH NG K
shroud:SH R AW D
shrub:SH R AH B
shrug:SH R AH G
shut:SH AH T
shy:SH AY
sick:S IH K
side:S AY D
sigh:S AY
sight:S AY T
sign:S AY N
signal:S IH G N AH L
silence:S AY L AH N S
silent:S AY L AH N T
silk:S IH L K
silly:S IH L IY
silver:S IH L V ER
similar:S IH M AH L ER
simple:S IH M P AH L
sin:S IH N
since:S IH N S
sing:S IH NG
singer:S IH NG ER
singing:S IH NG IH NG
single:S IH NG G AH L
sink:S IH NG K
sip:S IH P
sir:S ER
siren:S AY R AH N
sister:S IH S T ER
sit:S IH T
site:S AY T
six:S IH K S
size:S AY Z
skate:S K EY T
sketch:S K EH CH
ski:S K IY
skill:S K IH L
skin:S K IH N
skip:S K IH P
skirt:S K ER T
skull:S K AH L
sky:S K AY
slab:S L AE B
slam:S L AE M
slap:S L AE P
slate:S L EY T
slave:S L EY V
sleep:S L IY P
sleet:S L IY T
sleeve:S L IY V
slept:S L EH P T
slice:S L AY S
slid:S L IH D
slide:S L AY D
slight:S L AY T
slim:S L IH M
sling:S L IH NG
slip:S L IH P
slope:S L OW P
slot:S L AA T
slow:S L OW
slumber:S L AH M B ER
small:S M AO L
smart:S M AA R T
smash:S M AE SH
smell:S M EH L
smile:S M AY L
smoke:S M OW K
smooth:S M UW DH
snake:S N EY K
snap:S N AE P
snare:S N EH R
sneak:S N IY K
sniff:S N IH F
snow:S N OW
so:S OW
soak:S OW K
soap:S OW P
soar:S AO R
sob:S AA B
sober:S OW B ER
social:S OW SH AH L
sock:S AA K
soda:S OW D AH
sofa:S OW F AH
soft:S AO F T
softly:S AO F T L IY
soil:S OY L
solar:S OW L ER
solaris:S OW L AA R IH S
sold:S OW L D
soldier:S OW L JH ER
sole:S OW L
solid:S AA L AH D
solo:S OW L OW
solve:S AA L V
some:S AH M
somehow:S AH M HH AW
someone:S AH M W AH N
something:S AH M TH IH NG
sometime:S AH M T AY M
son:S AH N
song:S AO NG
soon:S UW N
soothe:S UW DH
soprano:S AH P R AE N OW
sore:S AO R
sorrow:S AA R OW
sorry:S AA R IY
sort:S AO R T
soul:S OW L
sound:S AW N D
soup:S UW P
sour:S AW R
source:S AO R S
south:S AW TH
space:S P EY S
spade:S P EY D
span:S P AE N
spare:S P EH R
spark:S P AA R K
sparkle:S P AA R K AH L
speak:S P IY K
spear:S P IH R
special:S P EH SH AH L
speech:S P IY CH
speed:S P IY D
spell:S P EH L
spend:S P EH N D
spent:S P EH N T
sphere:S F IH R
spice:S P AY S
spider:S P AY D ER
spill:S P IH L
spin:S P IH N
spine:S P AY N
spiral:S P AY R AH L
spirit:S P IH R AH T
spite:S P AY T
splash:S P L AE SH
splendid:S P L EH N D AH D
split:S P L IH T
spoil:S P OY L
spoke:S P OW K
spoken:S P OW K AH N
sponge:S P AH N JH
spoon:S P UW N
sport:S P AO R T
spot:S P AA T
spread:S P R EH D
spring:S P R IH NG
sprint:S P R IH N T
sprout:S P R AW T
spur:S P ER
spy:S P AY
squad:S K W AA D
square:S K W EH R
squeeze:S K W IY Z
stable:S T EY B AH L
stack:S T AE K
staff:S T AE F
stage:S T EY JH
stain:S T EY N
stair:S T EH R
stake:S T EY K
stale:S T EY L
stall:S T AO L
stamp:S T AE M P
stand:S T AE N D
star:S T AA R
stare:S T EH R
starlight:S T AA R L AY T
stars:S T AA R Z
start:S T AA R T
state:S T EY T
static:S T AE T IH K
station:S T EY SH AH N
statue:S T AE CH UW
stay:S T EY
steady:S T EH D IY
steal:S T IY L
steam:S T IY M
steel:S T IY L
steep:S T IY P
steer:S T IH R
stem:S T EH M
step:S T EH P
stereo:S T EH R IY OW
stern:S T ER N
stick:S T IH K
stiff:S T IH F
still:S T IH L
sting:S T IH NG
stir:S T ER
stitch:S T IH CH
stock:S T AA K
stole:S T OW L
stone:S T OW N
stood:S T UH D
stool:S T UW L
stop:S T AA P
store:S T AO R
storm:S T AO R M
story:S T AO R IY
stove:S T OW V
strain:S T R EY N
strand:S T R AE N D
strange:S T R EY N JH
strap:S T R AE P
straw:S T R AO
stray:S T R EY
stream:S T R IY M
street:S T R IY T
strength:S T R EH NG K TH
stress:S T R EH S
stretch:S T R EH CH
strict:S T R IH K T
stride:S T R AY D
strike:S T R AY K
string:S T R IH NG
strip:S T R IH P
strive:S T R AY V
stroke:S T R OW K
strong:S T R AO NG
struck:S T R AH K
study:S T AH D IY
stuff:S T AH F
stumble:S T AH M B AH L
stump:S T AH M P
stung:S T AH NG
style:S T AY L
subject:S AH B JH EH K T
submit:S AH B M IH T
subtle:S AH T AH L
such:S AH CH
sudden:S AH D AH N
suffer:S AH F ER
sugar:SH UH G ER
suggest:S AH G JH EH S T
suit:S UW T
suite:S W IY T
summer:S AH M ER
summit:S AH M AH T
summon:S AH M AH N
sun:S AH N
sunday:S AH N D EY
sung:S AH NG
sunk:S AH NG K
sunlight:S AH N L AY T
sunrise:S AH N R AY Z
sunset:S AH N S EH T
super:S UW P ER
supper:S AH P ER
supply:S AH P L AY
support:S AH P AO R T
suppose:S AH P OW Z
sure:SH UH R
surf:S ER F
surface:S ER F AH S
surge:S ER JH
surprise:S ER P R AY Z
surround:S ER AW N D
survey:S ER V EY
survive:S ER V AY V
suspect:S AH S P EH K T
suspend:S AH S P EH N D
sustain:S AH S T EY N
swallow:S W AA L OW
swamp:S W AA M P
swan:S W AA N
swap:S W AA P
swarm:S W AO R M
sway:S W EY
swear:S W EH R
sweat:S W EH T
sweep:S W IY P
sweet:S W IY T
swell:S W EH L
swept:S W EH P T
swift:S W IH F T
swim:S W IH M
swing:S W IH NG
swirl:S W ER L
switch:S W IH CH
sword:S AO R D
swore:S W AO R
sworn:S W AO R N
symbol:S IH M B AH L
symphony:S IH M F AH N IY
synth:S IH N TH
system:S IH S T AH M
table:T EY B AH L
tack:T AE K
tackle:T AE K AH L
tag:T AE G
tail:T EY L
take:T EY K
taken:T EY K AH N
tale:T EY L
talent:T AE L AH N T
talk:T AO K
tall:T AO L
tame:T EY M
tan:T AE N
tangle:T AE NG G AH L
tank:T AE NG K
tap:T AE P
tape:T EY P
target:T AA R G AH T
task:T AE S K
taste:T EY S T
taught:T AO T
tax:T AE K S
tea:T IY
teach:T IY CH
team:T IY M
tear:T IH R
tease:T IY Z
tell:T EH L
temper:T EH M P ER
temple:T EH M P AH L
tempo:T EH M P OW
tempt:T EH M P T
ten:T EH N
tend:T EH N D
tender:T EH N D ER
tenor:T EH N ER
tense:T EH N S
tent:T EH N T
term:T ER M
terra:T EH R AH
terror:T EH R ER
test:T EH S T
text:T EH K S T
than:DH AE N
thank:TH AE NG K
that:DH AE T
the:DH AH
theater:TH IY AH T ER
thee:DH IY
their:DH EH R
them:DH EH M
theme:TH IY M
then:DH EH N
theory:TH IH R IY
there:DH EH R
these:DH IY Z
they:DH EY
thick:TH IH K
thief:TH IY F
thin:TH IH N
thing:TH IH NG
think:TH IH NG K
third:TH ER D
thirst:TH ER S T
thirteen:TH ER T IY N
thirty:TH ER T IY
this:DH IH S
thorn:TH AO R N
those:DH OW Z
though:DH OW
thought:TH AO T
thousand:TH AW Z AH N D
thread:TH R EH D
threat:TH R EH T
three:TH R IY
threw:TH R UW
thrill:TH R IH L
thrive:TH R AY V
throat:TH R OW T
throne:TH R OW N
through:TH R UW
throw:TH R OW
thrust:TH R AH S T
thumb:TH AH M
thunder:TH AH N D ER
thus:DH AH S
thy:DH AY
tick:T IH K
ticket:T IH K AH T
tide:T AY D
tidy:T AY D IY
tie:T AY
tiger:T AY G ER
tight:T AY T
tile:T AY L
till:T IH L
tilt:T IH L T
timber:T IH M B ER
time:T AY M
timid:T IH M AH D
tin:T IH N
tingle:T IH NG G AH L
tiny:T AY N IY
tip:T IH P
tire:T AY R
titan:T AY T AH N
title:T AY T AH L
to:T UW
toast:T OW S T
today:T AH D EY
toe:T OW
together:T AH G EH DH ER
toil:T OY L
token:T OW K AH N
told:T OW L D
toll:T OW L
tomb:T UW M
tomorrow:T AH M AA R OW
tone:T OW N
tongue:T AH NG
tonight:T AH N AY T
too:T UW
took:T UH K
tool:T UW L
tooth:T UW TH
top:T AA P
topic:T AA P IH K
torch:T AO R CH
tore:T AO R
torn:T AO R N
torque:T AO R K
toss:T AO S
total:T OW T AH L
touch:T AH CH
tough:T AH F
tour:T UH R
toward:T AH W AO R D
tower:T AW ER
town:T AW N
toy:T OY
trace:T R EY S
track:T R AE K
tract:T R AE K T
trade:T R EY D
trail:T R EY L
train:T R EY N
trait:T R EY T
trance:T R AE N S
transfer:T R AE N S F ER
transit:T R AE N Z IH T
trap:T R AE P
trash:T R AE SH
travel:T R AE V AH L
tray:T R EY
tread:T R EH D
treasure:T R EH ZH ER
treat:T R IY T
tree:T R IY
tremble:T R EH M B AH L
trend:T R EH N D
trial:T R AY AH L
tribe:T R AY B
trick:T R IH K
tried:T R AY D
trifle:T R AY F AH L
trim:T R IH M
trio:T R IY OW
trip:T R IH P
triple:T R IH P AH L
triumph:T R AY AH M F
troll:T R OW L
troop:T R UW P
trophy:T R OW F IY
tropic:T R AA P IH K
trouble:T R AH B AH L
trough:T R AO F
trout:T R AW T
truck:T R AH K
true:T R UW
truly:T R UW L IY
trumpet:T R AH M P AH T
trunk:T R AH NG K
trust:T R AH S T
truth:T R UW TH
try:T R AY
tube:T UW B
tuck:T AH K
tuesday:T UW Z D EY
tuft:T AH F T
tug:T AH G
tulip:T UW L AH P
tumble:T AH M B AH L
tune:T UW N
tunnel:T AH N AH L
turbulence:T ER B Y AH L AH N S
turn:T ER N
turtle:T ER T AH L
tutor:T UW T ER
twelve:T W EH L V
twenty:T W EH N T IY
twice:T W AY S
twig:T W IH G
twilight:T W AY L AY T
twin:T W IH N
twine:T W AY N
twinkle:T W IH NG K AH L
twist:T W IH S T
two:T UW
type:T AY P
ultra:AH L T R AH
umbrella:AH M B R EH L AH
unable:AH N EY B AH L
unborn:AH N B AO R N
uncle:AH NG K AH L
under:AH N D ER
undone:AH N D AH N
unfold:AH N F OW L D
unify:Y UW N AH F AY
union:Y UW N Y AH N
unique:Y UW N IY K
unit:Y UW N AH T
unite:Y UW N AY T
unity:Y UW N AH T IY
universe:Y UW N AH V ER S
unknown:AH N N OW N
unless:AH N L EH S
unlike:AH N L AY K
unlock:AH N L AA K
unseen:AH N S IY N
until:AH N T IH L
unto:AH N T UW
up:AH P
update:AH P D EY T
uphold:AH P HH OW L D
uplift:AH P L IH F T
upon:AH P AA N
upper:AH P ER
upright:AH P R AY T
uproar:AH P R AO R
upset:AH P S EH T
upward:AH P W ER D
urban:ER B AH N
urge:ER JH
urgent:ER JH AH N T
us:AH S
use:Y UW Z
useful:Y UW S F AH L
user:Y UW Z ER
usual:Y UW ZH UW AH L
utter:AH T ER
vacant:V EY K AH N T
vacuum:V AE K Y UW M
vague:V EY G
vain:V EY N
vale:V EY L
valid:V AE L AH D
valley:V AE L IY
valor:V AE L ER
value:V AE L Y UW
valve:V AE L V
van:V AE N
vanish:V AE N IH SH
vapor:V EY P ER
vary:V EH R IY
vase:V EY S
vast:V AE S T
vault:V AO L T
vector:V EH K T ER
veil:V EY L
vein:V EY N
velum:V IY L AH M
velvet:V EH L V AH T
vendor:V EH N D ER
venom:V EH N AH M
vent:V EH N T
venture:V EH N CH ER
verb:V ER B
verge:V ER JH
verify:V EH R AH F AY
verse:V ER S
versus:V ER S AH S
vertex:V ER T EH K S
very:V EH R IY
vessel:V EH S AH L
vest:V EH S T
veteran:V EH T ER AH N
vibe:V AY B
vibrate:V AY B R EY T
vice:V AY S
victim:V IH K T IH M
victor:V IH K T ER
video:V IH D IY OW
view:V Y UW
vigor:V IH G ER
vile:V AY L
villa:V IH L AH
village:V IH L AH JH
vine:V AY N
vinyl:V AY N AH L
violet:V AY AH L AH T
violin:V AY AH L IH N
viper:V AY P ER
virgin:V ER JH AH N
virtual:V ER CH UW AH L
virtue:V ER CH UW
virus:V AY R AH S
visa:V IY Z AH
vision:V IH ZH AH N
visit:V IH Z IH T
visual:V IH ZH UW AH L
vital:V AY T AH L
vivid:V IH V AH D
vocal:V OW K AH L
voice:V OY S
voices:V OY S IH Z
void:V OY D
volt:V OW L T
volume:V AA L Y UW M
vote:V OW T
vortex:V AO R T EH K S
vow:V AW
vowel:V AW AH L
voyage:V OY IH JH
wade:W EY D
wage:W EY JH
wagon:W AE G AH N
waist:W EY S T
wait:W EY T
wake:W EY K
waken:W EY K AH N
walk:W AO K
wall:W AO L
wallet:W AA L AH T
walnut:W AO L N AH T
wander:W AA N D ER
want:W AA N T
war:W AO R
ward:W AO R D
warm:W AO R M
warmth:W AO R M TH
warn:W AO R N
warp:W AO R P
was:W AA Z
wash:W AA SH
wasp:W AA S P
waste:W EY S T
watch:W AA CH
water:W AO T ER
watt:W AA T
wave:W EY V
waveguide:W EY V G AY D
waver:W EY V ER
wax:W AE K S
way:W EY
we:W IY
weak:W IY K
wealth:W EH L TH
weapon:W EH P AH N
wear:W EH R
weary:W IH R IY
weather:W EH DH ER
weave:W IY V
web:W EH B
wed:W EH D
wedge:W EH JH
weed:W IY D
week:W IY K
weep:W IY P
weigh:W EY
weight:W EY T
weird:W IH R D
welcome:W EH L K AH M
weld:W EH L D
well:W EH L
went:W EH N T
wept:W EH P T
were:W ER
west:W EH S T
wet:W EH T
whale:W EY L
what:W AH T
wheat:W IY T
wheel:W IY L
when:W EH N
where:W EH R
which:W IH CH
while:W AY L
whim:W IH M
whip:W IH P
whirl:W ER L
whisper:W IH S P ER
white:W AY T
who:HH UW
whole:HH OW L
whom:HH UW M
whose:HH UW Z
why:W AY
wicked:W IH K AH D
wide:W AY D
widen:W AY D AH N
widow:W IH D OW
width:W IH D TH
wife:W AY F
wild:W AY L D
will:W IH L
willow:W IH L OW
win:W IH N
wind:W IH N D
window:W IH N D OW
wine:W AY N
wing:W IH NG
wink:W IH NG K
winner:W IH N ER
winter:W IH N T ER
wipe:W AY P
wire:W AY R
wisdom:W IH Z D AH M
wise:W AY Z
wish:W IH SH
wit:W IH T
witch:W IH CH
with:W IH DH
within:W IH DH IH N
without:W IH DH AW T
witness:W IH T N AH S
wizard:W IH Z ER D
woke:W OW K
wolf:W UH L F
woman:W UH M AH N
women:W IH M AH N
won:W AH N
wonder:W AH N D ER
wood:W UH D
wooden:W UH D AH N
wool:W UH L
word:W ER D
wore:W AO R
work:W ER K
world:W ER L D
worm:W ER M
worn:W AO R N
worry:W ER IY
worse:W ER S
worship:W ER SH AH P
worst:W ER S T
worth:W ER TH
worthy:W ER DH IY
would:W UH D
wound:W UW N D
wove:W OW V
wrap:R AE P
wrath:R AE TH
wreath:R IY TH
wreck:R EH K
wrench:R EH N CH
wrist:R IH S T
write:R AY T
writer:R AY T ER
written:R IH T AH N
wrong:R AO NG
wrote:R OW T
xenon:Z IY N AA N
yard:Y AA R D
yarn:Y AA R N
yawn:Y AO N
year:Y IH R
yearn:Y ER N
yeast:Y IY S T
yell:Y EH L
yellow:Y EH L OW
yes:Y EH S
yesterday:Y EH S T ER D EY
yet:Y EH T
yield:Y IY L D
yonder:Y AA N D ER
you:Y UW
young:Y AH NG
your:Y AO R
yours:Y AO R Z
yourself:Y ER S EH L F
youth:Y UW TH
zeal:Z IY L
zenith:Z IY N AH TH
zero:Z IH R OW
zest:Z EH S T
zinc:Z IH NG K
zip:Z IH P
zodiac:Z OW D IY AE K
zone:Z OW N
zoom:Z UW M
able:EY B AH L
aboard:AH B AO R D
abode:AH B OW D
abound:AH B AW N D
abroad:AH B R AO D
abrupt:AH B R AH P T
absorb:AH B Z AO R B
abstract:AE B S T R AE K T
absurd:AH B S ER D
abundant:AH B AH N D AH N T
abuse:AH B Y UW Z
academy:AH K AE D AH M IY
accelerate:AE K S EH L ER EY T
acclaim:AH K L EY M
accompany:AH K AH M P AH N IY
accomplish:AH K AA M P L IH SH
account:AH K AW N T
accurate:AE K Y ER AH T
accuse:AH K Y UW Z
ache:EY K
achieve:AH CH IY V
acid:AE S AH D
acknowledge:AE K N AA L IH JH
acoustic:AH K UW S T IH K
acquire:AH K W AY R
acre:EY K ER
acrobat:AE K R AH B AE T
actual:AE K CH UW AH L
acute:AH K Y UW T
adapt:AH D AE P T
adequate:AE D AH K W AH T
adjacent:AH JH EY S AH N T
admiral:AE D M ER AH L
adobe:AH D OW B IY
adopt:AH D AA P T
adorn:AH D AO R N
affection:AH F EH K SH AH N
affiliate:AH F IH L IY EY T
affirmative:AH F ER M AH T IH V
afflict:AH F L IH K T
afire:AH F AY R
afloat:AH F L OW T
afresh:AH F R EH SH
afterglow:AE F T ER G L OW
afternoon:AE F T ER N UW N
afterward:AE F T ER W ER D
agate:AE G AH T
aged:EY JH D
agenda:AH JH EH N D AH
ageless:EY JH L AH S
agile:AE JH AH L
aglow:AH G L OW
agony:AE G AH N IY
ailment:EY L M AH N T
airborne:EH R B AO R N
aircraft:EH R K R AE F T
airfield:EH R F IY L D
airline:EH R L AY N
airport:EH R P AO R T
airy:EH R IY
aisle:AY L
ajar:AH JH AA R
akin:AH K IH N
alabaster:AE L AH B AE S T ER
alchemy:AE L K AH M IY
alcohol:AE L K AH HH AO L
alcove:AE L K OW V
alder:AO L D ER
ale:EY L
algebra:AE L JH AH B R AH
alibi:AE L AH B AY
allegory:AE L AH G AO R IY
allergy:AE L ER JH IY
alley:AE L IY
alliance:AH L AY AH N S
allot:AH L AA T
alloy:AE L OY
allure:AH L UH R
almanac:AO L M AH N AE K
almond:AA M AH N D
aloft:AH L AO F T
aloha:AA L OW HH AA
aloof:AH L UW F
alpenglow:AE L P AH N G L OW
alphabet:AE L F AH B EH T
alpine:AE L P AY N
alright:AO L R AY T
alteration:AO L T ER EY SH AH N
alternate:AO L T ER N AH T
altitude:AE L T AH T UW D
aluminum:AH L UW M AH N AH M
amateur:AE M AH CH ER
amethyst:AE M AH TH IH S T
amid:AH M IH D
amidst:AH M IH D S T
amiss:AH M IH S
ammonia:AH M OW N Y AH
amnesty:AE M N AH S T IY
amoral:EY M AO R AH L
ampere:AE M P IH R
amplify:AE M P L AH F AY
amuck:AH M AH K
amulet:AE M Y AH L AH T
analog:AE N AH L AO G
analyze:AE N AH L AY Z
anarchy:AE N ER K IY
anatomy:AH N AE T AH M IY
ancestor:AE N S EH S T ER
anchor:AE NG K ER
android:AE N D R OY D
anecdote:AE N IH K D OW T
angelic:AE N JH EH L IH K
angled:AE NG G AH L D
angst:AE NG K S T
anguish:AE NG G W IH SH
animate:AE N AH M EY T
anise:AE N IH S
annex:AE N EH K S
annihilate:AH N AY AH L EY T
announce:AH N AW N S
annual:AE N Y UW AH L
anoint:AH N OY N T
anomaly:AH N AA M AH L IY
anonymous:AH N AA N AH M AH S
antenna:AE N T EH N AH
anterior:AE N T IH R IY ER
anthology:AE N TH AA L AH JH IY
antic:AE N T IH K
antidote:AE N T IH D OW T
antique:AE N T IY K
antler:AE N T L ER
anvil:AE N V AH L
anxious:AE NG K SH AH S
anybody:EH N IY B AA D IY
anymore:EH N IY M AO R
anytime:EH N IY T AY M
anywhere:EH N IY W EH R
aorta:EY AO R T AH
apathy:AE P AH TH IY
aperture:AE P ER CH ER
aphid:EY F IH D
apogee:AE P AH JH IY
apology:AH P AA L AH JH IY
apostle:AH P AA S AH L
apparel:AH P EH R AH L
apparent:AH P EH R AH N T
appetite:AE P AH T AY T
applaud:AH P L AO D
applause:AH P L AO Z
appoint:AH P OY N T
appraise:AH P R EY Z
approach:AH P R OW CH
approve:AH P R UW V
apricot:AE P R AH K AA T
apron:EY P R AH N
apt:AE P T
aqua:AA K W AH
aquatic:AH K W AE T IH K
aqueduct:AE K W AH D AH K T
arabesque:EH R AH B EH S K
arbor:AA R B ER
arcade:AA R K EY D
arcane:AA R K EY N
archaic:AA R K EY IH K
archer:AA R CH ER
archive:AA R K AY V
ardent:AA R D AH N T
ardor:AA R D ER
arduous:AA R JH UW AH S
argon:AA R G AA N
aria:AA R IY AH
arid:EH R AH D
aristocrat:ER IH S T AH K R AE T
armada:AA R M AA D AH
armchair:AA R M CH EH R
armistice:AA R M AH S T AH S
armory:AA R M ER IY
aroma:ER OW M AH
arose:ER OW Z
arouse:ER AW Z
arpeggio:AA R P EH JH IY OW
arrears:ER IH R Z
arrest:ER EH S T
arrogant:EH R AH G AH N T
arsenal:AA R S AH N AH L
arson:AA R S AH N
artery:AA R T ER IY
artful:AA R T F AH L
article:AA R T IH K AH L
artifice:AA R T AH F AH S
artisan:AA R T AH Z AH N
artistry:AA R T IH S T R IY
ascendant:AH S EH N D AH N T
ascension:AH S EH N SH AH N
ascent:AH S EH N T
ashamed:AH SH EY M D
ashen:AE SH AH N
ashore:AH SH AO R
ashtray:AE SH T R EY
askew:AH S K Y UW
aspen:AE S P AH N
asphalt:AE S F AO L T
aspirin:AE S P ER AH N
assail:AH S EY L
assault:AH S AO L T
assemble:AH S EH M B AH L
assent:AH S EH N T
asset:AE S EH T
assign:AH S AY N
associate:AH S OW S IY EY T
assort:AH S AO R T
asteroid:AE S T ER OY D
asthma:AE Z M AH
astonish:AH S T AA N IH SH
astound:AH S T AW N D
astray:AH S T R EY
astride:AH S T R AY D
astrology:AH S T R AA L AH JH IY
astronaut:AE S T R AH N AO T
astronomy:AH S T R AA N AH M IY
astute:AH S T UW T
asylum:AH S AY L AH M
athlete:AE TH L IY T
atmosphere:AE T M AH S F IH R
atoll:AE T AO L
atomic:AH T AA M IH K
atrophy:AE T R AH F IY
attach:AH T AE CH
attentive:AH T EH N T IH V
attest:AH T EH S T
attitude:AE T AH T UW D
attorney:AH T ER N IY
attract:AH T R AE K T
attribute:AE T R AH B Y UW T
auburn:AO B ER N
auction:AO K SH AH N
audible:AO D AH B AH L
audience:AO D IY AH N S
audit:AO D AH T
audition:AO D IH SH AH N
augment:AO G M EH N T
augur:AO G ER
aural:AO R AH L
austere:AO S T IH R
authentic:AO TH EH N T IH K
authorize:AO TH ER AY Z
automaton:AO T AA M AH T AA N
autumnal:AO T AH M N AH L
avalanche:AE V AH L AE N CH
avant:AA V AA N T
avarice:AE V ER AH S
avenge:AH V EH N JH
average:AE V ER IH JH
avert:AH V ER T
aviator:EY V IY EY T ER
avid:AE V AH D
avocado:AA V AH K AA D OW
avow:AH V AW
awash:AH W AA SH
awesome:AO S AH M
awkward:AO K W ER D
awning:AO N IH NG
ax:AE K S
axiom:AE K S IY AH M
axle:AE K S AH L
babble:B AE B AH L
baboon:B AE B UW N
bachelor:B AE CH ER L ER
backbone:B AE K B OW N
backdrop:B AE K D R AA P
background:B AE K G R AW N D
backpack:B AE K P AE K
backup:B AE K AH P
backward:B AE K W ER D
bacon:B EY K AH N
bacteria:B AE K T IH R IY AH
badger:B AE JH ER
baffle:B AE F AH L
bagel:B EY G AH L
baggage:B AE G IH JH
bail:B EY L
bait:B EY T
baker:B EY K ER
bakery:B EY K ER IY
balcony:B AE L K AH N IY
bald:B AO L D
bale:B EY L
ballast:B AE L AH S T
ballet:B AE L EY
balloon:B AH L UW N
ballot:B AE L AH T
ballroom:B AO L R UW M
bamboo:B AE M B UW
ban:B AE N
banana:B AH N AE N AH
bandage:B AE N D IH JH
bandit:B AE N D AH T
banjo:B AE N JH OW
banker:B AE NG K ER
bankrupt:B AE NG K R AH P T
banquet:B AE NG K W AH T
banter:B AE N T ER
baptism:B AE P T IH Z AH M
barb:B AA R B
barbaric:B AA R B EH R IH K
barbecue:B AA R B AH K Y UW
barbershop:B AA R B ER SH AA P
bard:B AA R D
barefoot:B EH R F UH T
barely:B EH R L IY
bargain:B AA R G AH N
barge:B AA R JH
baritone:B EH R AH T OW N
barley:B AA R L IY
baron:B EH R AH N
baroque:B ER OW K
barrack:B EH R AH K
barrage:B ER AA ZH
barren:B EH R AH N
barrier:B EH R IY ER
barter:B AA R T ER
basalt:B AH S AO L T
baseball:B EY S B AO L
baseline:B EY S L AY N
basement:B EY S M AH N T
bash:B AE SH
bashful:B AE SH F AH L
basil:B EY Z AH L
bask:B AE S K
bassoon:B AH S UW N
bastion:B AE S CH AH N
batch:B AE CH
bathrobe:B AE TH R OW B
bathroom:B AE TH R UW M
baton:B AH T AA N
batter:B AE T ER
battery:B AE T ER IY
bazaar:B AH Z AA R
beacon:B IY K AH N
beak:B IY K
beaker:B IY K ER
beam:B IY M
bearer:B EH R ER
bearing:B EH R IH NG
beaten:B IY T AH N
beaver:B IY V ER
beckon:B EH K AH N
bedlam:B EH D L AH M
bedrock:B EH D R AA K
bedroom:B EH D R UW M
bedside:B EH D S AY D
bedtime:B EH D T AY M
beech:B IY CH
beehive:B IY HH AY V
beer:B IH R
beet:B IY T
beetle:B IY T AH L
befall:B IH F AO L
befriend:B IH F R EH N D
beg:B EH G
beggar:B EH G ER
beginner:B IH G IH N ER
behalf:B IH HH AE F
behavior:B IH HH EY V Y ER
behold:B IH HH OW L D
behemoth:B IH HH IY M AH TH
belated:B IH L EY T AH D
belch:B EH L CH
belfry:B EH L F R IY
believe:B IH L IY V
bellow:B EH L OW
belly:B EH L IY
beloved:B IH L AH V D
beltway:B EH L T W EY
bemused:B IH M Y UW Z D
bender:B EH N D ER
benefit:B EH N AH F AH T
benign:B IH N AY N
bequest:B IH K W EH S T
bereft:B IH R EH F T
beret:B ER EY
berg:B ER G
berth:B ER TH
beseech:B IH S IY CH
beset:B IH S EH T
besiege:B IH S IY JH
bestow:B IH S T OW
betray:B IH T R EY
betroth:B IH T R AO TH
beverage:B EH V ER IH JH
beware:B IH W EH R
bewilder:B IH W IH L D ER
bias:B AY AH S
bicker:B IH K ER
bicycle:B AY S IH K AH L
bide:B AY D
bifocal:B AY F OW K AH L
bigot:B IH G AH T
bilge:B IH L JH
billet:B IH L AH T
billiard:B IH L Y ER D
billion:B IH L Y AH N
billow:B IH L OW
bin:B IH N
binaural:B AY N AO R AH L
binder:B AY N D ER
bingo:B IH NG G OW
biology:B AY AA L AH JH IY
biped:B AY P EH D
birch:B ER CH
birdsong:B ER D S AO NG
birthday:B ER TH D EY
birthright:B ER TH R AY T
biscuit:B IH S K AH T
bishop:B IH SH AH P
bison:B AY S AH N
bizarre:B AH Z AA R
blackberry:B L AE K B EH R IY
blackbird:B L AE K B ER D
blackout:B L AE K AW T
blacksmith:B L AE K S M IH TH
bladder:B L AE D ER
bland:B L AE N D
blanket:B L AE NG K AH T
blare:B L EH R
blasphemy:B L AE S F AH M IY
blatant:B L EY T AH N T
bleach:B L IY CH
bleary:B L IH R IY
bleat:B L IY T
blemish:B L EH M IH SH
blight:B L AY T
blindfold:B L AY N D F OW L D
blizzard:B L IH Z ER D
bloat:B L OW T
blob:B L AA B
blockade:B L AA K EY D
blond:B L AA N D
bloodshed:B L AH D SH EH D
bloodstream:B L AH D S T R IY M
blooper:B L UW P ER
blot:B L AA T
blotch:B L AA CH
blouse:B L AW S
blowout:B L OW AW T
blubber:B L AH B ER
bluebell:B L UW B EH L
blueberry:B L UW B EH R IY
bluebird:B L UW B ER D
blueprint:B L UW P R IH N T
blunder:B L AH N D ER
blunt:B L AH N T
blur:B L ER
blurt:B L ER T
bluster:B L AH S T ER
boar:B AO R
boast:B OW S T
bob:B AA B
bobbin:B AA B AH N
bodice:B AA D AH S
bodily:B AA D AH L IY
bog:B AA G
bogus:B OW G AH S
bohemian:B OW HH IY M IY AH N
boiler:B OY L ER
boisterous:B OY S T ER AH S
bolster:B OW L S T ER
bomb:B AA M
bombard:B AA M B AA R D
bonanza:B AH N AE N Z AH
bondage:B AA N D IH JH
bonfire:B AA N F AY R
bonnet:B AA N AH T
bonus:B OW N AH S
boneyard:B OW N Y AA R D
boogie:B UH G IY
bookcase:B UH K K EY S
booklet:B UH K L AH T
bookmark:B UH K M AA R K
bookstore:B UH K S T AO R
boolean:B UW L IY AH N
boon:B UW N
boor:B UH R
booth:B UW TH
bootleg:B UW T L EH G
booze:B UW Z
borax:B AO R AE K S
boredom:B AO R D AH M
borough:B ER OW
borzoi:B AO R Z OY
bosom:B UH Z AH M
botany:B AA T AH N IY
botch:B AA CH
bother:B AA DH ER
boulder:B OW L D ER
boulevard:B UH L AH V AA R D
bounce:B AW N S
bounty:B AW N T IY
bouquet:B OW K EY
bourbon:B ER B AH N
bout:B AW T
bovine:B OW V AY N
bowel:B AW AH L
bower:B AW ER
boxcar:B AA K S K AA R
boxer:B AA K S ER
boycott:B OY K AA T
brace:B R EY S
bracelet:B R EY S L AH T
bracken:B R AE K AH N
bracket:B R AE K AH T
brag:B R AE G
braid:B R EY D
braille:B R EY L
brainwash:B R EY N W AA SH
bramble:B R AE M B AH L
bran:B R AE N
brandy:B R AE N D IY
brash:B R AE SH
brat:B R AE T
bravado:B R AH V AA D OW
bravery:B R EY V ER IY
brawl:B R AO L
brawn:B R AO N
bray:B R EY
brazen:B R EY Z AH N
breach:B R IY CH
breadth:B R EH D TH
breaker:B R EY K ER
breakfast:B R EH K F AH S T
breakout:B R EY K AW T
breakthrough:B R EY K TH R UW
breast:B R EH S T
breathless:B R EH TH L AH S
breech:B R IY CH
breeder:B R IY D ER
breezy:B R IY Z IY
brethren:B R EH DH R AH N
brevity:B R EH V AH T IY
brewer:B R UW ER
briar:B R AY ER
bribe:B R AY B
bridal:B R AY D AH L
bridle:B R AY D AH L
briefcase:B R IY F K EY S
brigade:B R IH G EY D
brighten:B R AY T AH N
brilliant:B R IH L Y AH N T
brine:B R AY N
bristle:B R IH S AH L
brittle:B R IH T AH L
broach:B R OW CH
broadcast:B R AO D K AE S T
broaden:B R AO D AH N
brocade:B R OW K EY D
broccoli:B R AA K AH L IY
brochure:B R OW SH UH R
broil:B R OY L
broken:B R OW K AH N
broker:B R OW K ER
bronco:B R AA NG K OW
brooch:B R OW CH
brood:B R UW D
brotherhood:B R AH DH ER HH UH D
browbeat:B R AW B IY T
brownie:B R AW N IY
browse:B R AW Z
browser:B R AW Z ER
bruise:B R UW Z
brunch:B R AH N CH
brunette:B R UW N EH T
brunt:B R AH N T
brutal:B R UW T AH L
brute:B R UW T
buckaroo:B AH K ER UW
buckle:B AH K AH L
bucolic:B Y UW K AA L IH K
buddy:B AH D IY
buffalo:B AH F AH L OW
buffer:B AH F ER
buffet:B AH F EY
buffoon:B AH F UW N
bug:B AH G
bugle:B Y UW G AH L
builder:B IH L D ER
buildup:B IH L D AH P
bulge:B AH L JH
bulky:B AH L K IY
bulldog:B UH L D AO G
bulletin:B UH L AH T AH N
bully:B UH L IY
bum:B AH M
bumble:B AH M B AH L
bumper:B AH M P ER
bungalow:B AH NG G AH L OW
bungle:B AH NG G AH L
bunk:B AH NG K
bunker:B AH NG K ER
bunny:B AH N IY
bunting:B AH N T IH NG
buoy:B UW IY
buoyant:B OY AH N T
bureau:B Y UH R OW
burger:B ER G ER
burglar:B ER G L ER
burial:B EH R IY AH L
burlap:B ER L AE P
burly:B ER L IY
burner:B ER N ER
burnish:B ER N IH SH
burp:B ER P
burro:B ER OW
burrow:B ER OW
bursar:B ER S ER
bushel:B UH SH AH L
business:B IH Z N AH S
bust:B AH S T
bustle:B AH S AH L
butcher:B UH CH ER
butler:B AH T L ER
butte:B Y UW T
butterfly:B AH T ER F L AY
buttock:B AH T AH K
buzzard:B AH Z ER D
buzzer:B AH Z ER
bypass:B AY P AE S
bygone:B AY G AO N
bylaw:B AY L AO
bystander:B AY S T AE N D ER
byte:B AY T
cab:K AE B
cabal:K AH B AA L
cabaret:K AE B ER EY
cabbage:K AE B AH JH
cabinet:K AE B AH N AH T
cactus:K AE K T AH S
cadaver:K AH D AE V ER
caddie:K AE D IY
cadet:K AH D EH T
cadge:K AE JH
cafe:K AE F EY
cafeteria:K AE F AH T IH R IY AH
caffeine:K AE F IY N
caisson:K EY S AH N
cajole:K AH JH OW L
calamity:K AH L AE M AH T IY
calcium:K AE L S IY AH M
calculate:K AE L K Y AH L EY T
calendar:K AE L AH N D ER
calf:K AE F
caliber:K AE L AH B ER
calico:K AE L AH K OW
caliph:K EY L AH F
caller:K AO L ER
calling:K AO L IH NG
callous:K AE L AH S
callow:K AE L OW
calmness:K AA M N AH S
calorie:K AE L ER IY
calve:K AE V
calypso:K AH L IH P S OW
camber:K AE M B ER
cameo:K AE M IY OW
camper:K AE M P ER
campfire:K AE M P F AY R
campus:K AE M P AH S
canary:K AH N EH R IY
candid:K AE N D AH D
candidate:K AE N D AH D EY T
candor:K AE N D ER
canine:K EY N AY N
canister:K AE N AH S T ER
canker:K AE NG K ER
canned:K AE N D
cannibal:K AE N AH B AH L
canoe:K AH N UW
canopy:K AE N AH P IY
cantata:K AH N T AA T AH
canteen:K AE N T IY N
canter:K AE N T ER
canticle:K AE N T AH K AH L
canvas:K AE N V AH S
canvass:K AE N V AH S
caper:K EY P ER
capillary:K AE P AH L EH R IY
capitol:K AE P AH T AH L
capon:K EY P AA N
caprice:K AH P R IY S
capsize:K AE P S AY Z
capsule:K AE P S AH L
caption:K AE P SH AH N
captive:K AE P T IH V
captor:K AE P T ER
caramel:K AA R M AH L
carat:K EH R AH T
caravan:K EH R AH V AE N
carbide:K AA R B AY D
carbine:K AA R B AY N
carcass:K AA R K AH S
cardiac:K AA R D IY AE K
cardigan:K AA R D IH G AH N
cardinal:K AA R D AH N AH L
carefree:K EH R F R IY
careful:K EH R F AH L
careless:K EH R L AH S
caress:K ER EH S
caretaker:K EH R T EY K ER
caribou:K EH R AH B UW
carnage:K AA R N AH JH
carnal:K AA R N AH L
carnation:K AA R N EY SH AH N
carnival:K AA R N AH V AH L
carnivore:K AA R N AH V AO R
carouse:K ER AW Z
carp:K AA R P
carpenter:K AA R P AH N T ER
carriage:K EH R IH JH
carrier:K EH R IY ER
carrot:K EH R AH T
cartel:K AA R T EH L
carton:K AA R T AH N
cartoon:K AA R T UW N
cartridge:K AA R T R AH JH
carver:K AA R V ER
cascade:K AE S K EY D
cashew:K AE SH UW
cashier:K AE SH IH R
casing:K EY S IH NG
casino:K AH S IY N OW
cask:K AE S K
casket:K AE S K AH T
cassette:K AH S EH T
castaway:K AE S T AH W EY
caster:K AE S T ER
castigate:K AE S T AH G EY T
casual:K AE ZH UW AH L
casualty:K AE ZH AH L T IY
catalog:K AE T AH L AO G
catalyst:K AE T AH L AH S T
catapult:K AE T AH P AH L T
cataract:K AE T ER AE K T
catastrophe:K AH T AE S T R AH F IY
catcher:K AE CH ER
category:K AE T AH G AO R IY
cater:K EY T ER
catfish:K AE T F IH SH
cathedral:K AH TH IY D R AH L
cathode:K AE TH OW D
catholic:K AE TH L IH K
catnip:K AE T N IH P
catwalk:K AE T W AO K
caucus:K AO K AH S
cauldron:K AO L D R AH N
cauliflower:K AA L AH F L AW ER
causeway:K AO Z W EY
caustic:K AO S T IH K
caution:K AO SH AH N
cautious:K AO SH AH S
cavalier:K AE V AH L IH R
cavalry:K AE V AH L R IY
cavern:K AE V ER N
caviar:K AE V IY AA R
cavity:K AE V AH T IY
cavort:K AH V AO R T
ceaseless:S IY S L AH S
celebrate:S EH L AH B R EY T
celestial:S AH L EH S CH AH L
cellar:S EH L ER
cello:CH EH L OW
cellular:S EH L Y AH L ER
cemetery:S EH M AH T EH R IY
censor:S EH N S ER
censure:S EH N SH ER
census:S EH N S AH S
cent:S EH N T
centaur:S EH N T AO R
centipede:S EH N T AH P IY D
cereal:S IH R IY AH L
cerebral:S ER IY B R AH L
ceremony:S EH R AH M OW N IY
certify:S ER T AH F AY
cessation:S EH S EY SH AH N
chafe:CH EY F
chaff:CH AE F
chagrin:SH AH G R IH N
chain:CH EY N
chalet:SH AE L EY
chalice:CH AE L AH S
challenge:CH AE L AH N JH
chameleon:K AH M IY L Y AH N
champ:CH AE M P
champion:CH AE M P IY AH N
chancellor:CH AE N S ER L ER
chandler:CH AE N D L ER
changeling:CH EY N JH L IH NG
channel:CH AE N AH L
chaotic:K EY AA T IH K
chap:CH AE P
chaplain:CH AE P L AH N
char:CH AA R
character:K EH R IH K T ER
charade:SH ER EY D
charcoal:CH AA R K OW L
chariot:CH EH R IY AH T
charity:CH EH R AH T IY
charlatan:SH AA R L AH T AH N
charmer:CH AA R M ER
charter:CH AA R T ER
chasm:K AE Z AH M
chassis:CH AE S IY
chaste:CH EY S T
chasten:CH EY S AH N
chastise:CH AE S T AY Z
chatter:CH AE T ER
chauffeur:SH OW F ER
chauvinist:SH OW V AH N AH S T
cheapen:CH IY P AH N
cheat:CH IY T
checker:CH EH K ER
checkup:CH EH K AH P
cheddar:CH EH D ER
cheerful:CH IH R F AH L
cheetah:CH IY T AH
chef:SH EH F
chemical:K EH M AH K AH L
chemist:K EH M AH S T
cherish:CH EH R IH SH
cherry:CH EH R IY
cherub:CH EH R AH B
chess:CH EH S
chestnut:CH EH S N AH T
chevron:SH EH V R AA N
chew:CH UW
chick:CH IH K
chicken:CH IH K AH N
chide:CH AY D
chieftain:CH IY F T AH N
chiffon:SH IH F AA N
childhood:CH AY L D HH UH D
childish:CH AY L D IH SH
chili:CH IH L IY
chilly:CH IH L IY
chimney:CH IH M N IY
chimpanzee:CH IH M P AE N Z IY
china:CH AY N AH
chinchilla:CH IH N CH IH L AH
chink:CH IH NG K
chipmunk:CH IH P M AH NG K
chirp:CH ER P
chisel:CH IH Z AH L
chivalry:SH IH V AH L R IY
chive:CH AY V
chlorine:K L AO R IY N
chocolate:CH AO K L AH T
choice:CH OY S
choke:CH OW K
choler:K AA L ER
cholera:K AA L ER AH
chomp:CH AA M P
chopper:CH AA P ER
choral:K AO R AH L
chorale:K ER AE L
chore:CH AO R
chortle:CH AO R T AH L
chowder:CH AW D ER
christen:K R IH S AH N
chromatic:K R OW M AE T IH K
chronicle:K R AA N IH K AH L
chuckle:CH AH K AH L
chug:CH AH G
chum:CH AH M
chump:CH AH M P
chunk:CH AH NG K
churn:CH ER N
chute:SH UW T
cider:S AY D ER
cigar:S IH G AA R
cinema:S IH N AH M AH
cinnamon:S IH N AH M AH N
cipher:S AY F ER
circa:S ER K AH
circular:S ER K Y AH L ER
circulate:S ER K Y AH L EY T
circus:S ER K AH S
cistern:S IH S T ER N
citadel:S IH T AH D EH L
cite:S AY T
citizen:S IH T AH Z AH N
citrus:S IH T R AH S
civic:S IH V IH K
civilian:S AH V IH L Y AH N
clack:K L AE K
clad:K L AE D
clamor:K L AE M ER
clamp:K L AE M P
clan:K L AE N
clandestine:K L AE N D EH S T AH N
clangor:K L AE NG ER
clank:K L AE NG K
clapper:K L AE P ER
claret:K L EH R AH T
clarify:K L EH R AH F AY
clarinet:K L EH R AH N EH T
clarity:K L EH R AH T IY
classic:K L AE S IH K
classify:K L AE S AH F AY
clatter:K L AE T ER
clause:K L AO Z
claw:K L AO
cleanse:K L EH N Z
clearance:K L IH R AH N S
clearing:K L IH R IH NG
cleave:K L IY V
clef:K L EH F
cleft:K L EH F T
clemency:K L EH M AH N S IY
clench:K L EH N CH
clergy:K L ER JH IY
clever:K L EH V ER
cliche:K L IY SH EY
client:K L AY AH N T
climate:K L AY M AH T
climax:K L AY M AE K S
clinch:K L IH N CH
clink:K L IH NG K
clipper:K L IH P ER
clique:K L IY K
cloister:K L OY S T ER
clone:K L OW N
clot:K L AA T
clothe:K L OW DH
cloudburst:K L AW D B ER S T
cloudy:K L AW D IY
clout:K L AW T
clove:K L OW V
clover:K L OW V ER
clownish:K L AW N IH SH
clumsy:K L AH M Z IY
clung:K L AH NG
clunk:K L AH NG K
clutch:K L AH CH
clutter:K L AH T ER
coarse:K AO R S
coaster:K OW S T ER
cobble:K AA B AH L
cobbler:K AA B L ER
cobra:K OW B R AH
cobweb:K AA B W EH B
cockpit:K AA K P IH T
cocktail:K AA K T EY L
cocoa:K OW K OW
coconut:K OW K AH N AH T
cocoon:K AH K UW N
cod:K AA D
coddle:K AA D AH L
codex:K OW D EH K S
coerce:K OW ER S
coexist:K OW IH G Z IH S T
coffin:K AO F AH N
cog:K AA G
cogent:K OW JH AH N T
cognac:K OW N Y AE K
cohere:K OW HH IH R
coherent:K OW HH IH R AH N T
cohort:K OW HH AO R T
coiffure:K W AA F Y UH R
coinage:K OY N AH JH
coincide:K OW IH N S AY D
coke:K OW K
colander:K AA L AH N D ER
coldness:K OW L D N AH S
coleslaw:K OW L S L AO
colic:K AA L IH K
collaborate:K AH L AE B ER EY T
collage:K AH L AA ZH
collapse:K AH L AE P S
colleague:K AA L IY G
collide:K AH L AY D
collie:K AA L IY
collision:K AH L IH ZH AH N
cologne:K AH L OW N
colon:K OW L AH N
colonel:K ER N AH L
colonial:K AH L OW N IY AH L
colony:K AA L AH N IY
colossal:K AH L AA S AH L
colt:K OW L T
coma:K OW M AH
combine:K AH M B AY N
combo:K AA M B OW
combustible:K AH M B AH S T AH B AH L
comedy:K AA M AH D IY
comely:K AH M L IY
comet:K AA M AH T
comical:K AA M IH K AH L
comma:K AA M AH
command:K AH M AE N D
commence:K AH M EH N S
commend:K AH M EH N D
commerce:K AA M ER S
commissar:K AA M AH S AA R
commission:K AH M IH SH AH N
committee:K AH M IH T IY
commodity:K AH M AA D AH T IY
commodore:K AA M AH D AO R
commonwealth:K AA M AH N W EH L TH
commotion:K AH M OW SH AH N
commune:K AH M Y UW N
commute:K AH M Y UW T
compact:K AA M P AE K T
companion:K AH M P AE N Y AH N
company:K AH M P AH N IY
compare:K AH M P EH R
compel:K AH M P EH L
compensate:K AA M P AH N S EY T
compete:K AH M P IY T
competent:K AA M P AH T AH N T
compile:K AH M P AY L
complain:K AH M P L EY N
complete:K AH M P L IY T
complexion:K AH M P L EH K SH AH N
comply:K AH M P L AY
component:K AH M P OW N AH N T
composer:K AH M P OW Z ER
composite:K AH M P AA Z AH T
compost:K AA M P OW S T
compound:K AA M P AW N D
comprehend:K AA M P R AH HH EH N D
compress:K AH M P R EH S
comprise:K AH M P R AY Z
compromise:K AA M P R AH M AY Z
compulsion:K AH M P AH L SH AH N
computer:K AH M P Y UW T ER
comrade:K AA M R AE D
concave:K AA N K EY V
conceit:K AH N S IY T
conceive:K AH N S IY V
concentric:K AH N S EH N T R IH K
concert:K AA N S ER T
concise:K AH N S AY S
conclude:K AH N K L UW D
concord:K AA NG K AO R D
concrete:K AA N K R IY T
concur:K AH N K ER
condense:K AH N D EH N S
condition:K AH N D IH SH AH N
condor:K AA N D AO R
conduce:K AH N D UW S
conduct:K AA N D AH K T
conduit:K AA N D UW AH T
confederate:K AH N F EH D ER AH T
confer:K AH N F ER
confetti:K AH N F EH T IY
confide:K AH N F AY D
confine:K AH N F AY N
conflict:K AA N F L IH K T
conform:K AH N F AO R M
confound:K AH N F AW N D
confront:K AH N F R AH N T
confuse:K AH N F Y UW Z
congeal:K AH N JH IY L
congenial:K AH N JH IY N Y AH L
congest:K AH N JH EH S T
congress:K AA NG G R AH S
conifer:K AA N AH F ER
conjure:K AA N JH ER
connote:K AH N OW T
conquest:K AA NG K W EH S T
conscience:K AA N SH AH N S
conscious:K AA N SH AH S
conscript:K AA N S K R IH P T
conserve:K AH N S ER V
consider:K AH N S IH D ER
consign:K AH N S AY N
consist:K AH N S IH S T
consonant:K AA N S AH N AH N T
consort:K AA N S AO R T
conspire:K AH N S P AY R
constant:K AA N S T AH N T
constitute:K AA N S T AH T UW T
constrain:K AH N S T R EY N
construct:K AH N S T R AH K T
construe:K AH N S T R UW
consul:K AA N S AH L
consult:K AH N S AH L T
consume:K AH N S UW M
contact:K AA N T AE K T
contagion:K AH N T EY JH AH N
contemplate:K AA N T AH M P L EY T
contempt:K AH N T EH M P T
contend:K AH N T EH N D
contest:K AA N T EH S T
continue:K AH N T IH N Y UW
contour:K AA N T UH R
contract:K AA N T R AE K T
contradict:K AA N T R AH D IH K T
contrary:K AA N T R EH R IY
contrast:K AA N T R AE S T
contribute:K AH N T R IH B Y UW T
contrite:K AA N T R AY T
contrive:K AH N T R AY V
control:K AH N T R OW L
convene:K AH N V IY N
convent:K AA N V EH N T
converge:K AH N V ER JH
converse:K AA N V ER S
convex:K AA N V EH K S
convey:K AH N V EY
convict:K AH N V IH K T
convince:K AH N V IH N S
convoy:K AA N V OY
convulse:K AH N V AH L S
coo:K UW
cook:K UH K
cookie:K UH K IY
coolant:K UW L AH N T
coop:K UW P
cooperate:K OW AA P ER EY T
cope:K OW P
copious:K OW P IY AH S
copse:K AA P S
cordial:K AO R JH AH L
cordon:K AO R D AH N
corduroy:K AO R D ER OY
cork:K AO R K
cornea:K AO R N IY AH
cornet:K AO R N EH T
coronary:K AO R AH N EH R IY
corporal:K AO R P ER AH L
corps:K AO R
corpse:K AO R P S
corpus:K AO R P AH S
corral:K ER AE L
corridor:K AO R AH D ER
corrode:K ER OW D
corrupt:K ER AH P T
corset:K AO R S AH T
cortex:K AO R T EH K S
cosmetic:K AA Z M EH T IH K
costume:K AA S T UW M
cosy:K OW Z IY
cot:K AA T
cottage:K AA T AH JH
couch:K AW CH
cougar:K UW G ER
cough:K AO F
council:K AW N S AH L
counsel:K AW N S AH L
countenance:K AW N T AH N AH N S
counterpart:K AW N T ER P AA R T
countess:K AW N T AH S
countless:K AW N T L AH S
county:K AW N T IY
coupe:K UW P
coupon:K UW P AA N
courier:K ER IY ER
courtesy:K ER T AH S IY
courtyard:K AO R T Y AA R D
cove:K OW V
coven:K AH V AH N
covenant:K AH V AH N AH N T
covert:K OW V ER T
covet:K AH V AH T
coward:K AW ER D
cowboy:K AW B OY
cower:K AW ER
coyote:K AY OW T IY
cozy:K OW Z IY
crab:K R AE B
cracker:K R AE K ER
crackle:K R AE K AH L
cradle:K R EY D AH L
crafty:K R AE F T IY
crag:K R AE G
cram:K R AE M
cramp:K R AE M P
cranberry:K R AE N B EH R IY
crane:K R EY N
crank:K R AE NG K
cranny:K R AE N IY
crash:K R AE SH
crass:K R AE S
crater:K R EY T ER
crave:K R EY V
crayon:K R EY AA N
craze:K R EY Z
creaky:K R IY K IY
creamy:K R IY M IY
crease:K R IY S
create:K R IY EY T
creature:K R IY CH ER
credence:K R IY D AH N S
credo:K R IY D OW
creed:K R IY D
cremate:K R IY M EY T
creole:K R IY OW L
crescent:K R EH S AH N T
cress:K R EH S
crestfallen:K R EH S T F AO L AH N
crevice:K R EH V AH S
crib:K R IH B
cricket:K R IH K AH T
criminal:K R IH M AH N AH L
crimp:K R IH M P
cringe:K R IH N JH
crinkle:K R IH NG K AH L
cripple:K R IH P AH L
crisis:K R AY S AH S
criterion:K R AY T IH R IY AA N
critique:K R IH T IY K
critter:K R IH T ER
croak:K R OW K
crochet:K R OW SH EY
crock:K R AA K
crocodile:K R AA K AH D AY L
crony:K R OW N IY
crook:K R UH K
crooked:K R UH K AH D
croon:K R UW N
crop:K R AA P
crossbow:K R AO S B OW
crossroad:K R AO S R OW D
crotch:K R AA CH
crouch:K R AW CH
crowbar:K R OW B AA R
crucible:K R UW S AH B AH L
crucify:K R UW S AH F AY
cruelty:K R UW AH L T IY
crumb:K R AH M
crumpet:K R AH M P AH T
crumple:K R AH M P AH L
crunch:K R AH N CH
crusade:K R UW S EY D
crutch:K R AH CH
crux:K R AH K S
crypt:K R IH P T
cryptic:K R IH P T IH K
cub:K AH B
cubicle:K Y UW B AH K AH L
cuckoo:K UW K UW
cucumber:K Y UW K AH M B ER
cuddle:K AH D AH L
cue:K Y UW
cuff:K AH F
cuisine:K W IH Z IY N
culinary:K AH L AH N EH R IY
cull:K AH L
culminate:K AH L M AH N EY T
culprit:K AH L P R AH T
cult:K AH L T
cultivate:K AH L T AH V EY T
culture:K AH L CH ER
culvert:K AH L V ER T
cumbersome:K AH M B ER S AH M
cunning:K AH N IH NG
cupboard:K AH B ER D
cupid:K Y UW P AH D
cupola:K Y UW P AH L AH
curate:K Y UH R AH T
curator:K Y UH R EY T ER
curdle:K ER D AH L
curfew:K ER F Y UW
curio:K Y UH R IY OW
curiosity:K Y UH R IY AA S AH T IY
curler:K ER L ER
curly:K ER L IY
currency:K ER AH N S IY
curtail:K ER T EY L
curtsy:K ER T S IY
cushion:K UH SH AH N
custard:K AH S T ER D
custody:K AH S T AH D IY
customer:K AH S T AH M ER
cuticle:K Y UW T AH K AH L
cutlass:K AH T L AH S
cutlery:K AH T L ER IY
cutter:K AH T ER
cyclone:S AY K L OW N
cylinder:S IH L AH N D ER
cymbal:S IH M B AH L
cynic:S IH N IH K
cypress:S AY P R AH S
dab:D AE B
dabble:D AE B AH L
daddy:D AE D IY
daffodil:D AE F AH D IH L
dagger:D AE G ER
dainty:D EY N T IY
dairy:D EH R IY
dais:D EY AH S
dale:D EY L
dally:D AE L IY
dam:D AE M
dame:D EY M
damn:D AE M
dampen:D AE M P AH N
damsel:D AE M Z AH L
dancer:D AE N S ER
dandelion:D AE N D AH L AY AH N
dander:D AE N D ER
dandy:D AE N D IY
dangle:D AE NG G AH L
dank:D AE NG K
dapper:D AE P ER
dapple:D AE P AH L
daredevil:D EH R D EH V AH L
darken:D AA R K AH N
darkness:D AA R K N AH S
darn:D AA R N
dashboard:D AE SH B AO R D
dastard:D AE S T ER D
database:D EY T AH B EY S
daub:D AO B
daunt:D AO N T
dawdle:D AO D AH L
daybreak:D EY B R EY K
daydream:D EY D R IY M
daytime:D EY T AY M
daze:D EY Z
dazzle:D AE Z AH L
deacon:D IY K AH N
deadlock:D EH D L AA K
deadly:D EH D L IY
deaf:D EH F
deafen:D EH F AH N
dealer:D IY L ER
dealt:D EH L T
dean:D IY N
dearly:D IH R L IY
dearth:D ER TH
deathbed:D EH TH B EH D
debacle:D EY B AA K AH L
debar:D IH B AA R
debase:D IH B EY S
debris:D AH B R IY
debut:D EY B Y UW
decanter:D IH K AE N T ER
decease:D IH S IY S
deceit:D IH S IY T
deceive:D IH S IY V
december:D IH S EH M B ER
decent:D IY S AH N T
decibel:D EH S AH B EH L
decimal:D EH S AH M AH L
decimate:D EH S AH M EY T
decipher:D IH S AY F ER
decision:D IH S IH ZH AH N
decisive:D IH S AY S IH V
declaim:D IH K L EY M
decode:D IY K OW D
decor:D EY K AO R
decorate:D EH K ER EY T
decoy:D IY K OY
decrease:D IH K R IY S
decree:D IH K R IY
dedicate:D EH D AH K EY T
deduce:D IH D UW S
deduct:D IH D AH K T
deed:D IY D
deem:D IY M
deepen:D IY P AH N
deeply:D IY P L IY
deface:D IH F EY S
default:D IH F AO L T
defect:D IY F EH K T
defer:D IH F ER
defiant:D IH F AY AH N T
deficit:D EH F AH S AH T
defile:D IH F AY L
deflect:D IH F L EH K T
deform:D IH F AO R M
defraud:D IH F R AO D
deft:D EH F T
defunct:D IH F AH NG K T
defuse:D IY F Y UW Z
defy:D IH F AY
degrade:D IH G R EY D
deify:D EY AH F AY
deign:D EY N
deity:D IY AH T IY
deject:D IH JH EH K T
delegate:D EH L AH G EY T
delicate:D EH L AH K AH T
delicious:D IH L IH SH AH S
delirium:D IH L IH R IY AH M
delude:D IH L UW D
deluge:D EH L Y UW JH
deluxe:D AH L AH K S
delve:D EH L V
demeanor:D IH M IY N ER
demented:D IH M EH N T AH D
demise:D IH M AY Z
demo:D EH M OW
demolish:D IH M AA L IH SH
demote:D IH M OW T
demure:D IH M Y UH R
denial:D IH N AY AH L
denim:D EH N AH M
denote:D IH N OW T
denounce:D IH N AW N S
density:D EH N S AH T IY
dent:D EH N T
dental:D EH N T AH L
dentist:D EH N T AH S T
departed:D IH P AA R T AH D
depict:D IH P IH K T
deplete:D IH P L IY T
deplore:D IH P L AO R
deploy:D IH P L OY
deport:D IH P AO R T
depose:D IH P OW Z
deposit:D IH P AA Z AH T
depot:D IY P OW
deprave:D IH P R EY V
depress:D IH P R EH S
deprive:D IH P R AY V
deputy:D EH P Y AH T IY
derail:D IH R EY L
derange:D IH R EY N JH
derby:D ER B IY
deride:D ER AY D
derrick:D EH R IH K
desecrate:D EH S AH K R EY T
deserve:D IH Z ER V
desolate:D EH S AH L AH T
despise:D IH S P AY Z
despite:D IH S P AY T
dessert:D IH Z ER T
destine:D EH S T AH N
detach:D IH T AE CH
detain:D IH T EY N
deter:D IH T ER
detest:D IH T EH S T
detonate:D EH T AH N EY T
detour:D IY T UH R
detract:D IH T R AE K T
deuce:D UW S
develop:D IH V EH L AH P
deviate:D IY V IY EY T
devoid:D IH V OY D
devour:D IH V AW R
devout:D IH V AW T
dexterity:D EH K S T EH R AH T IY
diadem:D AY AH D EH M
diagnose:D AY AH G N OW S
diagonal:D AY AE G AH N AH L
diagram:D AY AH G R AE M
dialect:D AY AH L EH K T
dialog:D AY AH L AO G
diameter:D AY AE M AH T ER
diaper:D AY P ER
diaphragm:D AY AH F R AE M
dictate:D IH K T EY T
diction:D IH K SH AH N
diesel:D IY Z AH L
diet:D AY AH T
diffuse:D IH F Y UW S
digest:D AY JH EH S T
digit:D IH JH AH T
dignify:D IH G N AH F AY
dignity:D IH G N AH T IY
dike:D AY K
dilate:D AY L EY T
dilemma:D AH L EH M AH
diligent:D IH L AH JH AH N T
dill:D IH L
dilute:D AY L UW T
diminish:D IH M IH N IH SH
dimple:D IH M P AH L
din:D IH N
diner:D AY N ER
dinghy:D IH NG G IY
dingy:D IH N JH IY
dinosaur:D AY N AH S AO R
diocese:D AY AH S AH S
dioxide:D AY AA K S AY D
diploma:D AH P L OW M AH
diplomat:D IH P L AH M AE T
dire:D AY R
dirge:D ER JH
dirty:D ER T IY
disable:D IH S EY B AH L
disarm:D IH S AA R M
disaster:D IH Z AE S T ER
disband:D IH S B AE N D
discard:D IH S K AA R D
discern:D IH S ER N
discharge:D IH S CH AA R JH
disciple:D IH S AY P AH L
disclaim:D IH S K L EY M
disclose:D IH S K L OW Z
disco:D IH S K OW
discord:D IH S K AO R D
discount:D IH S K AW N T
discover:D IH S K AH V ER
discreet:D IH S K R IY T
discrete:D IH S K R IY T
discuss:D IH S K AH S
disdain:D IH S D EY N
disease:D IH Z IY Z
disgrace:D IH S G R EY S
disguise:D IH S G AY Z
disgust:D IH S G AH S T
dishevel:D IH SH EH V AH L
dishonor:D IH S AA N ER
dislike:D IH S L AY K
dismal:D IH Z M AH L
dismantle:D IH S M AE N T AH L
dismay:D IH S M EY
disobey:D IH S AH B EY
disorder:D IH S AO R D ER
dispatch:D IH S P AE CH
dispel:D IH S P EH L
dispense:D IH S P EH N S
disperse:D IH S P ER S
displace:D IH S P L EY S
displease:D IH S P L IY Z
dispose:D IH S P OW Z
dispute:D IH S P Y UW T
disrupt:D IH S R AH P T
dissect:D IH S EH K T
dissent:D IH S EH N T
dissipate:D IH S AH P EY T
dissolve:D IH Z AA L V
distill:D IH S T IH L
distinct:D IH S T IH NG K T
distort:D IH S T AO R T
distract:D IH S T R AE K T
distress:D IH S T R EH S
district:D IH S T R IH K T
distrust:D IH S T R AH S T
disturb:D IH S T ER B
disuse:D IH S Y UW S
ditto:D IH T OW
diva:D IY V AH
diver:D AY V ER
diverge:D AY V ER JH
diverse:D AY V ER S
divert:D AY V ER T
divest:D AY V EH S T
dividend:D IH V AH D EH N D
diviner:D IH V AY N ER
divorce:D IH V AO R S
divulge:D IH V AH L JH
dizzy:D IH Z IY
docile:D AA S AH L
docket:D AA K AH T
doctrine:D AA K T R AH N
document:D AA K Y AH M AH N T
dodger:D AA JH ER
doe:D OW
dogma:D AO G M AH
dole:D OW L
dolphin:D AA L F AH N
domestic:D AH M EH S T IH K
dominate:D AA M AH N EY T
domino:D AA M AH N OW
donate:D OW N EY T
donkey:D AA NG K IY
donor:D OW N ER
doodle:D UW D AH L
doom:D UW M
doomsday:D UW M Z D EY
doorbell:D AO R B EH L
doorman:D AO R M AH N
doorstep:D AO R S T EH P
doorway:D AO R W EY
dope:D OW P
dormant:D AO R M AH N T
dormer:D AO R M ER
dorsal:D AO R S AH L
dossier:D AO S IY EY
dote:D OW T
doublet:D AH B L AH T
doubtful:D AW T F AH L
dour:D AW ER
douse:D AW S
dowdy:D AW D IY
dowel:D AW AH L
downcast:D AW N K AE S T
downfall:D AW N F AO L
downgrade:D AW N G R EY D
downhill:D AW N HH IH L
download:D AW N L OW D
downpour:D AW N P AO R
downright:D AW N R AY T
downtown:D AW N T AW N
downward:D AW N W ER D
dowry:D AW R IY
doze:D OW Z
drab:D R AE B
drafty:D R AE F T IY
dragonfly:D R AE G AH N F L AY
dramatic:D R AH M AE T IH K
drape:D R EY P
drapery:D R EY P ER IY
drastic:D R AE S T IH K
drawback:D R AO B AE K
drawer:D R AO R
drawl:D R AO L
dreary:D R IH R IY
dredge:D R EH JH
dregs:D R EH G Z
drench:D R EH N CH
dresser:D R EH S ER
dribble:D R IH B AH L
drier:D R AY ER
drifter:D R IH F T ER
drinkable:D R IH NG K AH B AH L
drizzle:D R IH Z AH L
droll:D R OW L
drone:D R OW N
drool:D R UW L
droop:D R UW P
droplet:D R AA P L AH T
dropout:D R AA P AW T
dross:D R AO S
drought:D R AW T
drowsy:D R AW Z IY
drudge:D R AH JH
drug:D R AH G
druid:D R UW AH D
drummer:D R AH M ER
drunk:D R AH NG K
dryness:D R AY N AH S
dub:D AH B
dubious:D UW B IY AH S
duchess:D AH CH AH S
duct:D AH K T
dude:D UW D
duel:D UW AH L
duffel:D AH F AH L
dugout:D AH G AW T
dulcet:D AH L S AH T
dullness:D AH L N AH S
duly:D UW L IY
dumbbell:D AH M B EH L
dummy:D AH M IY
dumpling:D AH M P L IH NG
dun:D AH N
dunce:D AH N S
dungeon:D AH N JH AH N
dunk:D AH NG K
duo:D UW OW
dupe:D UW P
duplex:D UW P L EH K S
durable:D UH R AH B AH L
duration:D UH R EY SH AH N
duress:D UH R EH S
during:D UH R IH NG
dusky:D AH S K IY
dusty:D AH S T IY
dutiful:D UW T IH F AH L
dwarf:D W AO R F
dweller:D W EH L ER
dwindle:D W IH N D AH L
dye:D AY
dynamo:D AY N AH M OW
dynasty:D AY N AH S T IY
eaglet:IY G L AH T
eardrum:IH R D R AH M
earl:ER L
earnest:ER N AH S T
earphone:IH R F OW N
earring:IH R IH NG
earthly:ER TH L IY
earthquake:ER TH K W EY K
earthworm:ER TH W ER M
earwax:IH R W AE K S
easel:IY Z AH L
easily:IY Z AH L IY
eastern:IY S T ER N
eaves:IY V Z
ebb:EH B
ebony:EH B AH N IY
eccentric:IH K S EH N T R IH K
echelon:EH SH AH L AA N
eclectic:IH K L EH K T IH K
ecology:IH K AA L AH JH IY
economy:IH K AA N AH M IY
ecstasy:EH K S T AH S IY
eddy:EH D IY
edgy:EH JH IY
edible:EH D AH B AH L
edict:IY D IH K T
edifice:EH D AH F AH S
edify:EH D AH F AY
edition:AH D IH SH AH N
editor:EH D AH T ER
educate:EH JH AH K EY T
eel:IY L
eerie:IH R IY
efface:IH F EY S
effigy:EH F AH JH IY
effluent:EH F L UW AH N T
ego:IY G OW
egret:IY G R AH T
eider:AY D ER
eighteen:EY T IY N
eighty:EY T IY
eject:IH JH EH K T
elaborate:IH L AE B ER EY T
elapse:IH L AE P S
elastic:IH L AE S T IH K
elate:IH L EY T
elderly:EH L D ER L IY
eldest:EH L D AH S T
elective:IH L EH K T IH V
electron:IH L EH K T R AA N
elegant:EH L AH G AH N T
elegy:EH L AH JH IY
elementary:EH L AH M EH N T ER IY
elephant:EH L AH F AH N T
elf:EH L F
elicit:IH L IH S AH T
eligible:EH L AH JH AH B AH L
elite:IH L IY T
elixir:IH L IH K S ER
elk:EH L K
ellipse:IH L IH P S
elm:EH L M
elocution:EH L AH K Y UW SH AH N
elongate:IH L AO NG G EY T
elope:IH L OW P
eloquent:EH L AH K W AH N T
elude:IH L UW D
elusive:IH L UW S IH V
elves:EH L V Z
embank:EH M B AE NG K
embargo:EH M B AA R G OW
embark:EH M B AA R K
embarrass:EH M B EH R AH S
embassy:EH M B AH S IY
embed:EH M B EH D
embellish:EH M B EH L IH SH
embezzle:EH M B EH Z AH L
emblem:EH M B L AH M
embody:EH M B AA D IY
emboss:EH M B AO S
embroider:EH M B R OY D ER
embryo:EH M B R IY OW
emerald:EH M ER AH L D
emigrate:EH M AH G R EY T
eminent:EH M AH N AH N T
emissary:EH M AH S EH R IY
empathy:EH M P AH TH IY
emperor:EH M P ER ER
emphasis:EH M F AH S AH S
empiric:EH M P IH R IH K
empower:EH M P AW ER
empress:EH M P R AH S
emulate:EH M Y AH L EY T
enamel:IH N AE M AH L
enamor:IH N AE M ER
encamp:EH N K AE M P
encase:EH N K EY S
enclave:EH N K L EY V
enclose:EH N K L OW Z
encode:EH N K OW D
encore:AA NG K AO R
encounter:EH N K AW N T ER
encourage:EH N K ER IH JH
encroach:EH N K R OW CH
encrypt:EH N K R IH P T
endanger:EH N D EY N JH ER
endear:EH N D IH R
endeavor:EH N D EH V ER
ending:EH N D IH NG
endorse:EH N D AO R S
endow:EH N D AW
energetic:EH N ER JH EH T IH K
enforce:EH N F AO R S
engrave:EH N G R EY V
engross:EH N G R OW S
engulf:EH N G AH L F
enhance:EH N HH AE N S
enigma:IH N IH G M AH
enjoin:EH N JH OY N
enlarge:EH N L AA R JH
enlighten:EH N L AY T AH N
enlist:EH N L IH S T
enliven:EH N L AY V AH N
enmity:EH N M AH T IY
enormous:IH N AO R M AH S
enrich:EH N R IH CH
enroll:EH N R OW L
ensemble:AA N S AA M B AH L
enshrine:EH N SH R AY N
ensign:EH N S AH N
enslave:EH N S L EY V
ensnare:EH N S N EH R
ensue:EH N S UW
ensure:EH N SH UH R
entail:EH N T EY L
entangle:EH N T AE NG G AH L
enterprise:EH N T ER P R AY Z
entertain:EH N T ER T EY N
enthral:EH N TH R AO L
enthuse:EH N TH UW Z
entice:EH N T AY S
entitle:EH N T AY T AH L
entity:EH N T AH T IY
entomb:EH N T UW M
entourage:AA N T UH R AA ZH
entrance:EH N T R AH N S
entrap:EH N T R AE P
entreat:EH N T R IY T
entrench:EH N T R EH N CH
entrust:EH N T R AH S T
envelop:EH N V EH L AH P
envelope:EH N V AH L OW P
envious:EH N V IY AH S
envision:EH N V IH ZH AH N
envoy:EH N V OY
enzyme:EH N Z AY M
ephemeral:IH F EH M ER AH L
epigram:EH P AH G R AE M
epilogue:EH P AH L AO G
episode:EH P AH S OW D
epoch:EH P AH K
equate:IH K W EY T
equator:IH K W EY T ER
equinox:IY K W AH N AA K S
equity:EH K W AH T IY
err:ER
errand:EH R AH N D
erratic:IH R AE T IH K
erupt:IH R AH P T
escalate:EH S K AH L EY T
escapade:EH S K AH P EY D
escort:EH S K AO R T
esoteric:EH S AH T EH R IH K
espionage:EH S P IY AH N AA ZH
espresso:EH S P R EH S OW
esteem:AH S T IY M
estimate:EH S T AH M EY T
estuary:EH S CH UW EH R IY
etch:EH CH
eternity:IH T ER N AH T IY
ethereal:IH TH IH R IY AH L
ethic:EH TH IH K
ethnic:EH TH N IH K
eulogy:Y UW L AH JH IY
euphoria:Y UW F AO R IY AH
evacuate:IH V AE K Y UW EY T
evade:IH V EY D
evaluate:IH V AE L Y UW EY T
evaporate:IH V AE P ER EY T
eve:IY V
eventful:IH V EH N T F AH L
eventual:IH V EH N CH UW AH L
evergreen:EH V ER G R IY N
everyday:EH V R IY D EY
everyone:EH V R IY W AH N
everything:EH V R IY TH IH NG
everywhere:EH V R IY W EH R
evict:IH V IH K T
evidence:EH V AH D AH N S
evident:EH V AH D AH N T
evince:IH V IH N S
ewe:Y UW
exalt:IH G Z AO L T
examine:IH G Z AE M AH N
example:IH G Z AE M P AH L
excavate:EH K S K AH V EY T
excerpt:EH K S ER P T
exchange:IH K S CH EY N JH
excise:EH K S AY Z
exclaim:IH K S K L EY M
excursion:IH K S K ER ZH AH N
exempt:IH G Z EH M P T
exercise:EH K S ER S AY Z
exert:IH G Z ER T
exhibit:IH G Z IH B AH T
exhilarate:IH G Z IH L ER EY T
exhort:IH G Z AO R T
exhume:IH G Z Y UW M
exile:EH G Z AY L
exotic:IH G Z AA T IH K
expanse:IH K S P AE N S
expel:IH K S P EH L
expend:IH K S P EH N D
expense:IH K S P EH N S
explicit:IH K S P L IH S AH T
explode:IH K S P L OW D
exploit:EH K S P L OY T
exponent:EH K S P OW N AH N T
expound:IH K S P AW N D
exquisite:EH K S K W IH Z AH T
extant:EH K S T AH N T
exterior:IH K S T IH R IY ER
external:IH K S T ER N AH L
extinct:IH K S T IH NG K T
extol:IH K S T OW L
extort:IH K S T AO R T
extract:EH K S T R AE K T
extreme:IH K S T R IY M
exuberant:IH G Z UW B ER AH N T
exude:IH G Z UW D
exult:IH G Z AH L T
eyeball:AY B AO L
eyebrow:AY B R AW
eyelash:AY L AE SH
eyelid:AY L IH D
eyesight:AY S AY T
fabric:F AE B R IH K
facade:F AH S AA D
facet:F AE S AH T
facial:F EY SH AH L
factoid:F AE K T OY D
factory:F AE K T ER IY
factual:F AE K CH UW AH L
faculty:F AE K AH L T IY
fad:F AE D
fagot:F AE G AH T
failure:F EY L Y ER
faintly:F EY N T L IY
fairness:F EH R N AH S
faithful:F EY TH F AH L
falcon:F AE L K AH N
fallacy:F AE L AH S IY
fallout:F AO L AW T
fallow:F AE L OW
falsehood:F AO L S HH UH D
falter:F AO L T ER
familiar:F AH M IH L Y ER
famine:F AE M AH N
famish:F AE M IH SH
fanatic:F AH N AE T IH K
fang:F AE NG
fantasy:F AE N T AH S IY
faraway:F AA R AH W EY
farce:F AA R S
farewell:F EH R W EH L
farmer:F AA R M ER
farther:F AA R DH ER
fascinate:F AE S AH N EY T
fashion:F AE SH AH N
fatalism:F EY T AH L IH Z AH M
fateful:F EY T F AH L
fathom:F AE DH AH M
fatigue:F AH T IY G
fatten:F AE T AH N
faucet:F AO S AH T
faulty:F AO L T IY
fauna:F AO N AH
faux:F OW
favorite:F EY V ER IH T
fawn:F AO N
fearful:F IH R F AH L
fearless:F IH R L AH S
feasible:F IY Z AH B AH L
feat:F IY T
february:F EH B Y UW EH R IY
federal:F EH D ER AH L
fee:F IY
feeble:F IY B AH L
feedback:F IY D B AE K
feeler:F IY L ER
feign:F EY N
feint:F EY N T
feline:F IY L AY N
felon:F EH L AH N
felony:F EH L AH N IY
felt:F EH L T
femur:F IY M ER
fend:F EH N D
fender:F EH N D ER
ferment:F ER M EH N T
ferocious:F ER OW SH AH S
ferret:F EH R AH T
fertile:F ER T AH L
fervent:F ER V AH N T
fervor:F ER V ER
fester:F EH S T ER
festive:F EH S T IH V
festoon:F EH S T UW N
fetal:F IY T AH L
fetish:F EH T IH SH
fetter:F EH T ER
feud:F Y UW D
feudal:F Y UW D AH L
fiasco:F IY AE S K OW
fib:F IH B
fibula:F IH B Y AH L AH
fickle:F IH K AH L
fiddle:F IH D AH L
fidelity:F AH D EH L AH T IY
fidget:F IH JH AH T
fiend:F IY N D
fiery:F AY ER IY
fiesta:F IY EH S T AH
fig:F IH G
fighter:F AY T ER
figment:F IH G M AH N T
filament:F IH L AH M AH N T
filbert:F IH L B ER T
filet:F IH L EY
filigree:F IH L AH G R IY
fillet:F IH L EY
filly:F IH L IY
filthy:F IH L TH IY
finale:F AH N AE L IY
finance:F AH N AE N S
finch:F IH N CH
finder:F AY N D ER
finesse:F AH N EH S
finicky:F IH N IH K IY
finite:F AY N AY T
fir:F ER
firearm:F AY R AA R M
firefly:F AY R F L AY
fireplace:F AY R P L EY S
firewood:F AY R W UH D
firework:F AY R W ER K
firmament:F ER M AH M AH N T
fisherman:F IH SH ER M AH N
fissure:F IH SH ER
fitful:F IH T F AH L
fixate:F IH K S EY T
fixture:F IH K S CH ER
fizz:F IH Z
fizzle:F IH Z AH L
flabby:F L AE B IY
flack:F L AE K
flagpole:F L AE G P OW L
flagrant:F L EY G R AH N T
flail:F L EY L
flair:F L EH R
flake:F L EY K
flamboyant:F L AE M B OY AH N T
flamingo:F L AH M IH NG G OW
flank:F L AE NG K
flannel:F L AE N AH L
flap:F L AE P
flare:F L EH R
flask:F L AE S K
flatten:F L AE T AH N
flatter:F L AE T ER
flaunt:F L AO N T
flax:F L AE K S
flay:F L EY
flea:F L IY
fleck:F L EH K
fledge:F L EH JH
fleece:F L IY S
flick:F L IH K
flicker:F L IH K ER
flimsy:F L IH M Z IY
flinch:F L IH N CH
flint:F L IH N T
flirt:F L ER T
flit:F L IH T
flounder:F L AW N D ER
flourish:F L ER IH SH
flout:F L AW T
flown:F L OW N
flu:F L UW
fluff:F L AH F
fluke:F L UW K
flung:F L AH NG
flunk:F L AH NG K
flurry:F L ER IY
fluster:F L AH S T ER
flutter:F L AH T ER
flyer:F L AY ER
foal:F OW L
foe:F OW
foible:F OY B AH L
foil:F OY L
folder:F OW L D ER
foliage:F OW L IY IH JH
folklore:F OW K L AO R
folly:F AA L IY
fondle:F AA N D AH L
fondness:F AA N D N AH S
font:F AA N T
foolish:F UW L IH SH
football:F UH T B AO L
foothill:F UH T HH IH L
footnote:F UH T N OW T
footpath:F UH T P AE TH
footprint:F UH T P R IH N T
footstep:F UH T S T EH P
forage:F AO R IH JH
foray:F AO R EY
forbid:F ER B IH D
forbade:F ER B EY D
forceful:F AO R S F AH L
forearm:F AO R AA R M
forebode:F AO R B OW D
forecast:F AO R K AE S T
forehead:F AO R HH EH D
foreign:F AO R AH N
foremost:F AO R M OW S T
foresee:F AO R S IY
foreshadow:F AO R SH AE D OW
foresight:F AO R S AY T
foretell:F AO R T EH L
forewarn:F AO R W AO R N
forfeit:F AO R F AH T
forgery:F AO R JH ER IY
forlorn:F ER L AO R N
format:F AO R M AE T
formula:F AO R M Y AH L AH
forsake:F ER S EY K
forsaken:F ER S EY K AH N
fortify:F AO R T AH F AY
fortress:F AO R T R AH S
forum:F AO R AH M
foul:F AW L
founder:F AW N D ER
foundry:F AW N D R IY
fourteen:F AO R T IY N
fowl:F AW L
foyer:F OY ER
fracas:F R EY K AH S
fracture:F R AE K CH ER
fragile:F R AE JH AH L
fragment:F R AE G M AH N T
fragrant:F R EY G R AH N T
frail:F R EY L
frailty:F R EY L T IY
framework:F R EY M W ER K
franchise:F R AE N CH AY Z
frantic:F R AE N T IH K
fraud:F R AO D
fraught:F R AO T
fray:F R EY
freak:F R IY K
freckle:F R EH K AH L
freelance:F R IY L AE N S
freeway:F R IY W EY
freezer:F R IY Z ER
frenzy:F R EH N Z IY
frequent:F R IY K W AH N T
fresco:F R EH S K OW
freshen:F R EH SH AH N
fret:F R EH T
friar:F R AY ER
fricative:F R IH K AH T IH V
friction:F R IH K SH AH N
friday:F R AY D EY
friendly:F R EH N D L IY
frieze:F R IY Z
frigate:F R IH G AH T
fringe:F R IH N JH
frisk:F R IH S K
fritter:F R IH T ER
frivolous:F R IH V AH L AH S
frolic:F R AA L IH K
frontier:F R AH N T IH R
frosty:F R AO S T IY
froth:F R AO TH
frugal:F R UW G AH L
fudge:F AH JH
fugitive:F Y UW JH AH T IH V
fugue:F Y UW G
fulfill:F UH L F IH L
fullness:F UH L N AH S
fumble:F AH M B AH L
fume:F Y UW M
funnel:F AH N AH L
furl:F ER L
furlong:F ER L AO NG
furnish:F ER N IH SH
furniture:F ER N AH CH ER
furor:F Y UH R AO R
furrow:F ER OW
furry:F ER IY
furthermore:F ER DH ER M AO R
furtive:F ER T IH V
fuselage:F Y UW S AH L AA ZH
fuss:F AH S
fussy:F AH S IY
futile:F Y UW T AH L
futon:F UW T AA N
future:F Y UW CH ER
fuzz:F AH Z
fuzzy:F AH Z IY
gab:G AE B
gable:G EY B AH L
gadget:G AE JH AH T
gag:G AE G
gaiety:G EY AH T IY
gait:G EY T
gala:G EY L AH
galactic:G AH L AE K T IH K
gall:G AO L
gallant:G AE L AH N T
galleon:G AE L IY AH N
gallon:G AE L AH N
gallop:G AE L AH P
gallows:G AE L OW Z
galore:G AH L AO R
gamble:G AE M B AH L
gambol:G AE M B AH L
gamut:G AE M AH T
gander:G AE N D ER
gangster:G AE NG S T ER
gaping:G EY P IH NG
garb:G AA R B
garbage:G AA R B IH JH
garble:G AA R B AH L
gardenia:G AA R D IY N Y AH
gargle:G AA R G AH L
gargoyle:G AA R G OY L
garland:G AA R L AH N D
garner:G AA R N ER
garnet:G AA R N AH T
garnish:G AA R N IH SH
garret:G EH R AH T
garrison:G EH R AH S AH N
garter:G AA R T ER
gash:G AE SH
gasket:G AE S K AH T
gasoline:G AE S AH L IY N
gasp:G AE S P
gateway:G EY T W EY
gavel:G AE V AH L
gawk:G AO K
gazebo:G AH Z IY B OW
gazelle:G AH Z EH L
gazette:G AH Z EH T
gearbox:G IH R B AA K S
gecko:G EH K OW
geek:G IY K
gel:JH EH L
gelatin:JH EH L AH T AH N
gemstone:JH EH M S T OW N
gender:JH EH N D ER
gene:JH IY N
generate:JH EH N ER EY T
generic:JH AH N EH R IH K
generous:JH EH N ER AH S
genesis:JH EH N AH S AH S
genial:JH IY N Y AH L
genie:JH IY N IY
genius:JH IY N Y AH S
genre:ZH AA N R AH
gentile:JH EH N T AY L
gentry:JH EH N T R IY
geology:JH IY AA L AH JH IY
geometry:JH IY AA M AH T R IY
geranium:JH ER EY N IY AH M
germ:JH ER M
geyser:G AY Z ER
ghastly:G AE S T L IY
ghetto:G EH T OW
ghoul:G UW L
gibber:JH IH B ER
giddy:G IH D IY
gig:G IH G
gigantic:JH AY G AE N T IH K
gilded:G IH L D AH D
gill:G IH L
gimmick:G IH M IH K
gin:JH IH N
ginger:JH IH N JH ER
giraffe:JH ER AE F
girder:G ER D ER
girdle:G ER D AH L
girth:G ER TH
gist:JH IH S T
giveaway:G IH V AH W EY
gizzard:G IH Z ER D
glacier:G L EY SH ER
gladden:G L AE D AH N
gladiator:G L AE D IY EY T ER
glamor:G L AE M ER
gland:G L AE N D
glassy:G L AE S IY
glaze:G L EY Z
glean:G L IY N
glee:G L IY
gleeful:G L IY F AH L
glen:G L EH N
glider:G L AY D ER
glitter:G L IH T ER
gloat:G L OW T
global:G L OW B AH L
globule:G L AA B Y UW L
gloomy:G L UW M IY
glorify:G L AO R AH F AY
glorious:G L AO R IY AH S
glossary:G L AA S ER IY
glossy:G L AO S IY
glottal:G L AA T AH L
glottis:G L AA T AH S
glower:G L AW ER
glucose:G L UW K OW S
glum:G L AH M
glut:G L AH T
glutton:G L AH T AH N
gnarled:N AA R L D
gnash:N AE SH
gnat:N AE T
gnaw:N AO
gnome:N OW M
goad:G OW D
goalie:G OW L IY
gobble:G AA B AH L
goblet:G AA B L AH T
goblin:G AA B L AH N
godsend:G AA D S EH N D
goggle:G AA G AH L
goldfish:G OW L D F IH SH
golf:G AA L F
gondola:G AA N D AH L AH
gong:G AO NG
goodness:G UH D N AH S
goodwill:G UH D W IH L
goof:G UW F
gopher:G OW F ER
gorgeous:G AO R JH AH S
gorilla:G ER IH L AH
gory:G AO R IY
gosling:G AA Z L IH NG
gossip:G AA S AH P
gothic:G AA TH IH K
gouge:G AW JH
gourd:G AO R D
gourmet:G UH R M EY
governor:G AH V ER N ER
gown:G AW N
graceful:G R EY S F AH L
gracious:G R EY SH AH S
gradient:G R EY D IY AH N T
gradual:G R AE JH UW AH L
graduate:G R AE JH UW EY T
graft:G R AE F T
gram:G R AE M
grammar:G R AE M ER
granary:G R EY N ER IY
grandeur:G R AE N JH ER
grandma:G R AE N M AA
grandpa:G R AE N P AA
granite:G R AE N AH T
granny:G R AE N IY
granule:G R AE N Y UW L
graphic:G R AE F IH K
grapple:G R AE P AH L
grasshopper:G R AE S HH AA P ER
grate:G R EY T
gratify:G R AE T AH F AY
grating:G R EY T IH NG
gratitude:G R AE T AH T UW D
gravel:G R AE V AH L
gravitate:G R AE V AH T EY T
gravy:G R EY V IY
grease:G R IY S
greedy:G R IY D IY
gremlin:G R EH M L AH N
grenade:G R AH N EY D
greyhound:G R EY HH AW N D
grievance:G R IY V AH N S
grieve:G R IY V
grievous:G R IY V AH S
griffin:G R IH F AH N
grimace:G R IH M AH S
grime:G R AY M
grimy:G R AY M IY
grinder:G R AY N D ER
gristle:G R IH S AH L
gritty:G R IH T IY
grizzly:G R IH Z L IY
grocer:G R OW S ER
groggy:G R AA G IY
groin:G R OY N
groom:G R UW M
grope:G R OW P
gross:G R OW S
grotesque:G R OW T EH S K
grotto:G R AA T OW
grouch:G R AW CH
groundwork:G R AW N D W ER K
grouper:G R UW P ER
grout:G R AW T
grovel:G R AA V AH L
growl:G R AW L
grub:G R AH B
grudge:G R AH JH
gruel:G R UW AH L
gruesome:G R UW S AH M
gruff:G R AH F
grumble:G R AH M B AH L
grumpy:G R AH M P IY
grunt:G R AH N T
guano:G W AA N OW
guarantee:G EH R AH N T IY
guardian:G AA R D IY AH N
guava:G W AA V AH
guerrilla:G ER IH L AH
guidebook:G AY D B UH K
guideline:G AY D L AY N
guile:G AY L
guise:G AY Z
gulch:G AH L CH
gully:G AH L IY
gulp:G AH L P
gumbo:G AH M B OW
gumption:G AH M P SH AH N
gunfire:G AH N F AY R
gunman:G AH N M AH N
gunpowder:G AH N P AW D ER
gurgle:G ER G AH L
guru:G UH R UW
gush:G AH SH
gusto:G AH S T OW
gutter:G AH T ER
guzzle:G AH Z AH L
gymnast:JH IH M N AH S T
gypsy:JH IH P S IY
gyro:JH AY R OW
habitat:HH AE B AH T AE T
hack:HH AE K
hacker:HH AE K ER
hackney:HH AE K N IY
haddock:HH AE D AH K
haggard:HH AE G ER D
haggle:HH AE G AH L
hailstone:HH EY L S T OW N
haircut:HH EH R K AH T
hairdo:HH EH R D UW
hairline:HH EH R L AY N
hairpin:HH EH R P IH N
hale:HH EY L
halibut:HH AE L AH B AH T
hallmark:HH AO L M AA R K
hallow:HH AE L OW
hallucinate:HH AH L UW S AH N EY T
hallway:HH AO L W EY
halogen:HH AE L AH JH AH N
halve:HH AE V
ham:HH AE M
hamlet:HH AE M L AH T
hammock:HH AE M AH K
hamper:HH AE M P ER
hamster:HH AE M S T ER
handbag:HH AE N D B AE G
handbook:HH AE N D B UH K
handcuff:HH AE N D K AH F
handful:HH AE N D F UH L
handicap:HH AE N D IY K AE P
handkerchief:HH AE NG K ER CH IH F
handmade:HH AE N D M EY D
handout:HH AE N D AW T
handset:HH AE N D S EH T
handsome:HH AE N S AH M
handwriting:HH AE N D R AY T IH NG
handy:HH AE N D IY
hangar:HH AE NG ER
hanger:HH AE NG ER
hangman:HH AE NG M AH N
hangover:HH AE NG OW V ER
hank:HH AE NG K
hanker:HH AE NG K ER
haphazard:HH AE P HH AE Z ER D
hapless:HH AE P L AH S
happiness:HH AE P IY N AH S
harangue:HH ER AE NG
harass:HH ER AE S
harbinger:HH AA R B AH N JH ER
harden:HH AA R D AH N
hardship:HH AA R D SH IH P
hardware:HH AA R D W EH R
hardwood:HH AA R D W UH D
hardy:HH AA R D IY
hare:HH EH R
harem:HH EH R AH M
hark:HH AA R K
harlot:HH AA R L AH T
harmless:HH AA R M L AH S
harmonic:HH AA R M AA N IH K
harness:HH AA R N AH S
harpoon:HH AA R P UW N
harpsichord:HH AA R P S AH K AO R D
harrow:HH EH R OW
harsh:HH AA R SH
hash:HH AE SH
hasp:HH AE S P
hassle:HH AE S AH L
hasten:HH EY S AH N
hasty:HH EY S T IY
hatchery:HH AE CH ER IY
hatchet:HH AE CH AH T
hateful:HH EY T F AH L
hatred:HH EY T R AH D
haughty:HH AO T IY
haunch:HH AO N CH
haven:HH EY V AH N
haversack:HH AE V ER S AE K
havoc:HH AE V AH K
hawthorn:HH AO TH AO R N
haystack:HH EY S T AE K
hazard:HH AE Z ER D
hazel:HH EY Z AH L
hazy:HH EY Z IY
headache:HH EH D EY K
headband:HH EH D B AE N D
header:HH EH D ER
headlight:HH EH D L AY T
headline:HH EH D L AY N
headlong:HH EH D L AO NG
headphone:HH EH D F OW N
headquarters:HH EH D K W AO R T ER Z
headway:HH EH D W EY
healer:HH IY L ER
healthy:HH EH L TH IY
hearken:HH AA R K AH N
hearse:HH ER S
heartache:HH AA R T EY K
heartbeat:HH AA R T B IY T
heartbreak:HH AA R T B R EY K
hearten:HH AA R T AH N
heartfelt:HH AA R T F EH L T
heartland:HH AA R T L AE N D
heartless:HH AA R T L AH S
hearty:HH AA R T IY
heater:HH IY T ER
heath:HH IY TH
heathen:HH IY DH AH N
heather:HH EH DH ER
heave:HH IY V
heavenly:HH EH V AH N L IY
hectic:HH EH K T IH K
hedgehog:HH EH JH HH AA G
heedless:HH IY D L AH S
hefty:HH EH F T IY
heifer:HH EH F ER
heighten:HH AY T AH N
heinous:HH EY N AH S
heirloom:EH R L UW M
helicopter:HH EH L IH K AA P T ER
helium:HH IY L IY AH M
helmet:HH EH L M AH T
helpful:HH EH L P F AH L
helpless:HH EH L P L AH S
hemisphere:HH EH M AH S F IH R
hemlock:HH EH M L AA K
hemp:HH EH M P
hen:HH EH N
herald:HH EH R AH L D
herbal:ER B AH L
heresy:HH EH R AH S IY
heretic:HH EH R AH T IH K
heritage:HH EH R AH T AH JH
hermit:HH ER M AH T
heroic:HH IH R OW IH K
heroin:HH EH R OW AH N
heroine:HH EH R OW AH N
heron:HH EH R AH N
herring:HH EH R IH NG
hesitate:HH EH Z AH T EY T
hew:HH Y UW
hexagon:HH EH K S AH G AA N
heyday:HH EY D EY
hiatus:HH AY EY T AH S
hibernate:HH AY B ER N EY T
hiccup:HH IH K AH P
hickory:HH IH K ER IY
hideous:HH IH D IY AH S
hideout:HH AY D AW T
hierarchy:HH AY ER AA R K IY
highland:HH AY L AH N D
highlight:HH AY L AY T
highness:HH AY N AH S
hijack:HH AY JH AE K
hike:HH AY K
hilarious:HH IH L EH R IY AH S
hillside:HH IH L S AY D
hilltop:HH IH L T AA P
hilt:HH IH L T
hinder:HH IH N D ER
hindrance:HH IH N D R AH N S
hinge:HH IH N JH
hinterland:HH IH N T ER L AE N D
hippie:HH IH P IY
hippo:HH IH P OW
hireling:HH AY R L IH NG
hiss:HH IH S
historian:HH IH S T AO R IY AH N
historic:HH IH S T AO R IH K
hitch:HH IH CH
hither:HH IH DH ER
hoarse:HH AO R S
hoax:HH OW K S
hobble:HH AA B AH L
hobnob:HH AA B N AA B
hobo:HH OW B OW
hockey:HH AA K IY
hodgepodge:HH AA JH P AA JH
hoe:HH OW
hog:HH AO G
hoist:HH OY S T
holder:HH OW L D ER
holler:HH AA L ER
holly:HH AA L IY
holocaust:HH AA L AH K AO S T
holster:HH OW L S T ER
homage:AA M AH JH
homecoming:HH OW M K AH M IH NG
homeland:HH OW M L AE N D
homely:HH OW M L IY
homemade:HH OW M M EY D
homestead:HH OW M S T EH D
homework:HH OW M W ER K
homicide:HH AA M AH S AY D
homily:HH AA M AH L IY
hone:HH OW N
honeycomb:HH AH N IY K OW M
honeydew:HH AH N IY D UW
honeymoon:HH AH N IY M UW N
honk:HH AO NG K
honorary:AA N ER EH R IY
hoof:HH UH F
hookup:HH UH K AH P
hooligan:HH UW L IH G AH N
hoop:HH UW P
hoot:HH UW T
hop:HH AA P
hopeful:HH OW P F AH L
hopeless:HH OW P L AH S
hopper:HH AA P ER
horde:HH AO R D
horizontal:HH AO R AH Z AA N T AH L
hormone:HH AO R M OW N
hornet:HH AO R N AH T
horoscope:HH AO R AH S K OW P
horrendous:HH ER EH N D AH S
horrible:HH AO R AH B AH L
horrid:HH AO R AH D
horrify:HH AO R AH F AY
horseback:HH AO R S B AE K
horseman:HH AO R S M AH N
horseshoe:HH AO R S SH UW
hose:HH OW Z
hospice:HH AA S P AH S
hospitable:HH AA S P IH T AH B AH L
hospital:HH AA S P IH T AH L
hostage:HH AA S T AH JH
hostel:HH AA S T AH L
hostess:HH OW S T AH S
hostile:HH AA S T AH L
hotbed:HH AA T B EH D
hotdog:HH AA T D AO G
hound:HH AW N D
hourglass:AW R G L AE S
hourly:AW R L IY
houseboat:HH AW S B OW T
household:HH AW S HH OW L D
housewife:HH AW S W AY F
housework:HH AW S W ER K
hovel:HH AH V AH L
howdy:HH AW D IY
howitzer:HH AW IH T S ER
hub:HH AH B
hubbub:HH AH B AH B
huckleberry:HH AH K AH L B EH R IY
huddle:HH AH D AH L
huff:HH AH F
hulk:HH AH L K
humane:HH Y UW M EY N
humanity:HH Y UW M AE N AH T IY
humid:HH Y UW M AH D
humiliate:HH Y UW M IH L IY EY T
humility:HH Y UW M IH L AH T IY
hummingbird:HH AH M IH NG B ER D
hump:HH AH M P
humus:HH Y UW M AH S
hunch:HH AH N CH
hungry:HH AH NG G R IY
hunk:HH AH NG K
hunter:HH AH N T ER
hurricane:HH ER AH K EY N
hurtle:HH ER T AH L
husband:HH AH Z B AH N D
husk:HH AH S K
husky:HH AH S K IY
hustle:HH AH S AH L
hut:HH AH T
hyacinth:HH AY AH S IH N TH
hybrid:HH AY B R AH D
hydra:HH AY D R AH
hydrant:HH AY D R AH N T
hydrate:HH AY D R EY T
hydrogen:HH AY D R AH JH AH N
hyena:HH AY IY N AH
hygiene:HH AY JH IY N
hype:HH AY P
hyphen:HH AY F AH N
hypnosis:HH IH P N OW S AH S
hypocrite:HH IH P AH K R IH T
hysteria:HH IH S T EH R IY AH
icicle:AY S IH K AH L
icing:AY S IH NG
icy:AY S IY
idealism:AY D IY AH L IH Z AH M
identical:AY D EH N T AH K AH L
identify:AY D EH N T AH F AY
identity:AY D EH N T AH T IY
idiom:IH D IY AH M
idiot:IH D IY AH T
idly:AY D L IY
idyllic:AY D IH L IH K
igloo:IH G L UW
ignition:IH G N IH SH AH N
ignorant:IH G N ER AH N T
ilk:IH L K
illegal:IH L IY G AH L
illegible:IH L EH JH AH B AH L
illicit:IH L IH S AH T
illness:IH L N AH S
illogical:IH L AA JH IH K AH L
illuminate:IH L UW M AH N EY T
illusion:IH L UW ZH AH N
illustrate:IH L AH S T R EY T
imagery:IH M IH JH R IY
imbibe:IH M B AY B
imitate:IH M AH T EY T
immaculate:IH M AE K Y AH L AH T
immanent:IH M AH N AH N T
immature:IH M AH CH UH R
immediate:IH M IY D IY AH T
immense:IH M EH N S
immerse:IH M ER S
immigrate:IH M AH G R EY T
imminent:IH M AH N AH N T
immobile:IH M OW B AH L
immoral:IH M AO R AH L
immortal:IH M AO R T AH L
immune:IH M Y UW N
imp:IH M P
impair:IH M P EH R
impale:IH M P EY L
impart:IH M P AA R T
impartial:IH M P AA R SH AH L
impasse:IH M P AE S
impatient:IH M P EY SH AH N T
impeach:IH M P IY CH
impede:IH M P IY D
impel:IH M P EH L
impend:IH M P EH N D
imperative:IH M P EH R AH T IH V
imperial:IH M P IH R IY AH L
imperil:IH M P EH R AH L
impetus:IH M P AH T AH S
impious:IH M P IY AH S
implant:IH M P L AE N T
implement:IH M P L AH M AH N T
implicit:IH M P L IH S AH T
implode:IH M P L OW D
implore:IH M P L AO R
impolite:IH M P AH L AY T
impostor:IH M P AA S T ER
impotent:IH M P AH T AH N T
impound:IH M P AW N D
imprint:IH M P R IH N T
imprison:IH M P R IH Z AH N
impromptu:IH M P R AA M P T UW
improper:IH M P R AA P ER
improvise:IH M P R AH V AY Z
impudent:IH M P Y AH D AH N T
impulsive:IH M P AH L S IH V
impure:IH M P Y UH R
impute:IH M P Y UW T
inane:IH N EY N
inaugurate:IH N AO G Y ER EY T
incense:IH N S EH N S
incentive:IH N S EH N T IH V
inception:IH N S EH P SH AH N
incessant:IH N S EH S AH N T
incident:IH N S AH D AH N T
incinerate:IH N S IH N ER EY T
incision:IH N S IH ZH AH N
incite:IH N S AY T
incline:IH N K L AY N
include:IH N K L UW D
incognito:IH N K AA G N IY T OW
incoherent:IH N K OW HH IH R AH N T
incredible:IH N K R EH D AH B AH L
increment:IH NG K R AH M AH N T
incubate:IH NG K Y AH B EY T
incur:IH N K ER
indebted:IH N D EH T AH D
indecent:IH N D IY S AH N T
indefinite:IH N D EH F AH N AH T
indent:IH N D EH N T
indicate:IH N D AH K EY T
indict:IH N D AY T
indifferent:IH N D IH F ER AH N T
indigent:IH N D IH JH AH N T
indignant:IH N D IH G N AH N T
indirect:IH N D ER EH K T
individual:IH N D AH V IH JH AH W AH L
indolent:IH N D AH L AH N T
indulge:IH N D AH L JH
industry:IH N D AH S T R IY
inept:IH N EH P T
inert:IH N ER T
inertia:IH N ER SH AH
inevitable:IH N EH V AH T AH B AH L
infallible:IH N F AE L AH B AH L
infamous:IH N F AH M AH S
infancy:IH N F AH N S IY
infantry:IH N F AH N T R IY
infatuate:IH N F AE CH UW EY T
infect:IH N F EH K T
inferior:IH N F IH R IY ER
infernal:IH N F ER N AH L
inferno:IH N F ER N OW
infest:IH N F EH S T
infidel:IH N F AH D EH L
infiltrate:IH N F IH L T R EY T
infinity:IH N F IH N AH T IY
infirm:IH N F ER M
inflame:IH N F L EY M
inflate:IH N F L EY T
inflect:IH N F L EH K T
inflict:IH N F L IH K T
influence:IH N F L UW AH N S
influx:IH N F L AH K S
informal:IH N F AO R M AH L
infrared:IH N F R AH R EH D
infringe:IH N F R IH N JH
infuriate:IH N F Y UH R IY EY T
infuse:IH N F Y UW Z
ingenious:IH N JH IY N Y AH S
ingest:IH N JH EH S T
ingot:IH NG G AH T
ingrain:IH N G R EY N
ingrate:IH N G R EY T
inhabit:IH N HH AE B AH T
inherent:IH N HH IH R AH N T
inhibit:IH N HH IH B AH T
inhuman:IH N HH Y UW M AH N
inject:IH N JH EH K T
injure:IH N JH ER
injustice:IH N JH AH S T AH S
inkle:IH NG K AH L
inkling:IH NG K L IH NG
inlay:IH N L EY
inlet:IH N L EH T
inmate:IH N M EY T
inn:IH N
innate:IH N EY T
inning:IH N IH NG
innocence:IH N AH S AH N S
innovate:IH N AH V EY T
input:IH N P UH T
inquest:IH NG K W EH S T
inroad:IH N R OW D
insane:IH N S EY N
inscribe:IH N S K R AY B
insecure:IH N S IH K Y UH R
insert:IH N S ER T
insidious:IH N S IH D IY AH S
insignia:IH N S IH G N IY AH
insincere:IH N S IH N S IH R
insinuate:IH N S IH N Y UW EY T
insipid:IH N S IH P AH D
insolent:IH N S AH L AH N T
insomnia:IH N S AA M N IY AH
inspect:IH N S P EH K T
inspire:IH N S P AY R
install:IH N S T AO L
instance:IH N S T AH N S
instigate:IH N S T AH G EY T
instill:IH N S T IH L
institute:IH N S T AH T UW T
instrument:IH N S T R AH M AH N T
insulate:IH N S AH L EY T
insulin:IH N S AH L AH N
insure:IH N SH UH R
integer:IH N T AH JH ER
integral:IH N T AH G R AH L
integrate:IH N T AH G R EY T
integrity:IH N T EH G R AH T IY
intellect:IH N T AH L EH K T
intelligent:IH N T EH L AH JH AH N T
intelligible:IH N T EH L AH JH AH B AH L
interact:IH N T ER AE K T
intercept:IH N T ER S EH P T
intercom:IH N T ER K AA M
interim:IH N T ER AH M
interior:IH N T IH R IY ER
interlude:IH N T ER L UW D
internal:IH N T ER N AH L
interpret:IH N T ER P R AH T
interrupt:IH N T ER AH P T
intersect:IH N T ER S EH K T
interval:IH N T ER V AH L
intervene:IH N T ER V IY N
intimate:IH N T AH M AH T
intimidate:IH N T IH M AH D EY T
intone:IH N T OW N
intrepid:IH N T R EH P AH D
intricate:IH N T R AH K AH T
intrigue:IH N T R IY G
intrinsic:IH N T R IH N S IH K
introduce:IH N T R AH D UW S
intrude:IH N T R UW D
inundate:IH N AH N D EY T
invalid:IH N V AE L AH D
invaluable:IH N V AE L Y AH B AH L
invariable:IH N V EH R IY AH B AH L
invasion:IH N V EY ZH AH N
inverse:IH N V ER S
invert:IH N V ER T
inwardly:IH N W ER D L IY
iodine:AY AH D AY N
irate:AY R EY T
iris:AY R AH S
irk:ER K
ironic:AY R AA N IH K
irony:AY R AH N IY
irrational:IH R AE SH AH N AH L
irregular:IH R EH G Y AH L ER
irrelevant:IH R EH L AH V AH N T
irrigate:IH R AH G EY T
irritate:IH R AH T EY T
isolate:AY S AH L EY T
isotope:AY S AH T OW P
itch:IH CH
iterate:IH T ER EY T
itinerary:AY T IH N ER EH R IY
ivy:AY V IY
jab:JH AE B
jabber:JH AE B ER
jackal:JH AE K AH L
jackass:JH AE K AE S
jackpot:JH AE K P AA T
jaded:JH EY D AH D
jagged:JH AE G AH D
jaguar:JH AE G W AA R
jalopy:JH AH L AA P IY
jamb:JH AE M
jamboree:JH AE M B ER IY
jangle:JH AE NG G AH L
janitor:JH AE N AH T ER
january:JH AE N Y UW EH R IY
jargon:JH AA R G AH N
jasmine:JH AE Z M AH N
jasper:JH AE S P ER
jaunt:JH AO N T
jaunty:JH AO N T IY
javelin:JH AE V AH L AH N
jawbone:JH AO B OW N
jaywalk:JH EY W AO K
jealousy:JH EH L AH S IY
jeer:JH IH R
jell:JH EH L
jeopardize:JH EH P ER D AY Z
jeopardy:JH EH P ER D IY
jerk:JH ER K
jerky:JH ER K IY
jersey:JH ER Z IY
jester:JH EH S T ER
jetsam:JH EH T S AH M
jettison:JH EH T AH S AH N
jetty:JH EH T IY
jewelry:JH UW AH L R IY
jibe:JH AY B
jiffy:JH IH F IY
jig:JH IH G
jiggle:JH IH G AH L
jigsaw:JH IH G S AO
jilt:JH IH L T
jingle:JH IH NG G AH L
jinx:JH IH NG K S
jitter:JH IH T ER
jive:JH AY V
jockey:JH AA K IY
jocular:JH AA K Y AH L ER
jog:JH AA G
jogger:JH AA G ER
jostle:JH AA S AH L
jot:JH AA T
joust:JH AW S T
jovial:JH OW V IY AH L
jowl:JH AW L
joyous:JH OY AH S
jubilant:JH UW B AH L AH N T
jubilee:JH UW B AH L IY
judgment:JH AH JH M AH N T
judicial:JH UW D IH SH AH L
judo:JH UW D OW
jug:JH AH G
juggle:JH AH G AH L
jugular:JH AH G Y AH L ER
juicy:JH UW S IY
jukebox:JH UW K B AA K S
july:JH UW L AY
jumble:JH AH M B AH L
jumbo:JH AH M B OW
jumper:JH AH M P ER
junction:JH AH NG K SH AH N
juncture:JH AH NG K CH ER
juniper:JH UW N AH P ER
junket:JH AH NG K AH T
junta:HH UH N T AH
juror:JH UH R ER
justifiable:JH AH S T AH F AY AH B AH L
justify:JH AH S T AH F AY
jut:JH AH T
juvenile:JH UW V AH N AY L
juxtapose:JH AH K S T AH P OW Z
kale:K EY L
kaleidoscope:K AH L AY D AH S K OW P
kangaroo:K AE NG G ER UW
karat:K EH R AH T
karate:K ER AA T IY
karma:K AA R M AH
kayak:K AY AE K
keel:K IY L
keenly:K IY N L IY
keeper:K IY P ER
keg:K EH G
kennel:K EH N AH L
kerchief:K ER CH IH F
kerosene:K EH R AH S IY N
ketchup:K EH CH AH P
keyboard:K IY B AO R D
keyhole:K IY HH OW L
keynote:K IY N OW T
keystone:K IY S T OW N
keyword:K IY W ER D
khaki:K AE K IY
kickoff:K IH K AO F
kidnap:K IH D N AE P
kidney:K IH D N IY
killer:K IH L ER
kilowatt:K IH L AH W AA T
kilt:K IH L T
kimono:K IH M OW N OW
kin:K IH N
kindle:K IH N D AH L
kindness:K AY N D N AH S
kindred:K IH N D R AH D
kinetic:K AH N EH T IH K
kinfolk:K IH N F OW K
kingfisher:K IH NG F IH SH ER
kink:K IH NG K
kinship:K IH N SH IH P
kiosk:K IY AA S K
kipper:K IH P ER
kisser:K IH S ER
kitschy:K IH CH IY
kitty:K IH T IY
kiwi:K IY W IY
knack:N AE K
knapsack:N AE P S AE K
knave:N EY V
knead:N IY D
kneecap:N IY K AE P
knell:N EH L
knickers:N IH K ER Z
knoll:N OW L
knuckle:N AH K AH L
koala:K OW AA L AH
kosher:K OW SH ER
kudos:K UW D OW Z
lab:L AE B
laborer:L EY B ER ER
labyrinth:L AE B ER IH N TH
lacework:L EY S W ER K
lackluster:L AE K L AH S T ER
laconic:L AH K AA N IH K
lacquer:L AE K ER
lad:L AE D
laden:L EY D AH N
ladle:L EY D AH L
lagoon:L AH G UW N
lair:L EH R
lambskin:L AE M S K IH N
lament:L AH M EH N T
laminate:L AE M AH N EY T
lampoon:L AE M P UW N
lamppost:L AE M P P OW S T
lance:L AE N S
landfall:L AE N D F AO L
landfill:L AE N D F IH L
landlady:L AE N D L EY D IY
landlord:L AE N D L AO R D
landmark:L AE N D M AA R K
landscape:L AE N D S K EY P
landslide:L AE N D S L AY D
languid:L AE NG G W AH D
languish:L AE NG G W IH SH
lanky:L AE NG K IY
lapel:L AH P EH L
lapse:L AE P S
laptop:L AE P T AA P
larceny:L AA R S AH N IY
lard:L AA R D
largely:L AA R JH L IY
largo:L AA R G OW
lariat:L EH R IY AH T
larva:L AA R V AH
larynx:L EH R IH NG K S
lash:L AE SH
lass:L AE S
lasso:L AE S OW
lasting:L AE S T IH NG
latch:L AE CH
latent:L EY T AH N T
lateral:L AE T ER AH L
latex:L EY T EH K S
lath:L AE TH
lathe:L EY DH
lather:L AE DH ER
latitude:L AE T AH T UW D
lattice:L AE T AH S
laud:L AO D
laughable:L AE F AH B AH L
laughter:L AE F T ER
launder:L AO N D ER
laundry:L AO N D R IY
laurel:L AO R AH L
lavish:L AE V IH SH
lawful:L AO F AH L
lawless:L AO L AH S
lawmaker:L AO M EY K ER
lawsuit:L AO S UW T
lawyer:L OY ER
lax:L AE K S
layman:L EY M AH N
layoff:L EY AO F
layout:L EY AW T
laziness:L EY Z IY N AH S
leach:L IY CH
leader:L IY D ER
leaflet:L IY F L AH T
league:L IY G
leaky:L IY K IY
lean:L IY N
leapfrog:L IY P F R AO G
learned:L ER N AH D
learner:L ER N ER
leash:L IY SH
leaven:L EH V AH N
lecture:L EH K CH ER
ledge:L EH JH
leech:L IY CH
leek:L IY K
leer:L IH R
leery:L IH R IY
leftover:L EH F T OW V ER
legacy:L EH G AH S IY
legal:L IY G AH L
legate:L EH G AH T
legendary:L EH JH AH N D EH R IY
legion:L IY JH AH N
legislate:L EH JH AH S L EY T
legitimate:L AH JH IH T AH M AH T
leisure:L IY ZH ER
lemma:L EH M AH
lemonade:L EH M AH N EY D
lemur:L IY M ER
lender:L EH N D ER
lengthen:L EH NG K TH AH N
lengthy:L EH NG K TH IY
lenient:L IY N Y AH N T
lentil:L EH N T AH L
leopard:L EH P ER D
leper:L EH P ER
lesion:L IY ZH AH N
lessen:L EH S AH N
lesser:L EH S ER
lethal:L IY TH AH L
lethargy:L EH TH ER JH IY
lettuce:L EH T AH S
levee:L EH V IY
level:L EH V AH L
leverage:L EH V ER IH JH
levitate:L EH V AH T EY T
levity:L EH V AH T IY
levy:L EH V IY
lewd:L UW D
lexicon:L EH K S AH K AA N
liable:L AY AH B AH L
liaison:L IY EY Z AA N
liar:L AY ER
libel:L AY B AH L
liberal:L IH B ER AH L
liberate:L IH B ER EY T
librarian:L AY B R EH R IY AH N
license:L AY S AH N S
lichen:L AY K AH N
lick:L IH K
lieutenant:L UW T EH N AH N T
lifeboat:L AY F B OW T
lifeguard:L AY F G AA R D
lifeless:L AY F L AH S
lifelike:L AY F L AY K
lifeline:L AY F L AY N
lifelong:L AY F L AO NG
lifetime:L AY F T AY M
ligament:L IH G AH M AH N T
lightbulb:L AY T B AH L B
lighten:L AY T AH N
lighter:L AY T ER
lighthouse:L AY T HH AW S
lightning:L AY T N IH NG
likewise:L AY K W AY Z
liking:L AY K IH NG
lilt:L IH L T
limber:L IH M B ER
limbo:L IH M B OW
limestone:L AY M S T OW N
limp:L IH M P
limpid:L IH M P AH D
lineage:L IH N IY IH JH
lineup:L AY N AH P
linguist:L IH NG G W AH S T
lining:L AY N IH NG
linkage:L IH NG K IH JH
linoleum:L AH N OW L IY AH M
lint:L IH N T
lintel:L IH N T AH L
lioness:L AY AH N AH S
lipstick:L IH P S T IH K
liquefy:L IH K W AH F AY
liqueur:L IH K ER
liquor:L IH K ER
lisp:L IH S P
listless:L IH S T L AH S
litany:L IH T AH N IY
liter:L IY T ER
literal:L IH T ER AH L
literary:L IH T ER EH R IY
literate:L IH T ER AH T
lithe:L AY DH
litigate:L IH T AH G EY T
litter:L IH T ER
livable:L IH V AH B AH L
liven:L AY V AH N
livery:L IH V ER IY
livestock:L AY V S T AA K
livid:L IH V AH D
lizard:L IH Z ER D
llama:L AA M AH
loadstone:L OW D S T OW N
loafer:L OW F ER
loam:L OW M
loath:L OW TH
loathe:L OW DH
lobby:L AA B IY
lobe:L OW B
lobster:L AA B S T ER
locale:L OW K AE L
locality:L OW K AE L AH T IY
locate:L OW K EY T
locker:L AA K ER
locket:L AA K AH T
lockjaw:L AA K JH AO
lockout:L AA K AW T
locksmith:L AA K S M IH TH
locomotion:L OW K AH M OW SH AH N
locust:L OW K AH S T
lodger:L AA JH ER
lodging:L AA JH IH NG
lofty:L AO F T IY
logger:L AO G ER
logical:L AA JH IH K AH L
loin:L OY N
loiter:L OY T ER
loll:L AA L
lollipop:L AA L IY P AA P
loneliness:L OW N L IY N AH S
loner:L OW N ER
longbow:L AO NG B OW
longevity:L AA N JH EH V AH T IY
longing:L AO NG IH NG
longitude:L AA N JH AH T UW D
lookout:L UH K AW T
loony:L UW N IY
loophole:L UW P HH OW L
loosen:L UW S AH N
loot:L UW T
lop:L AA P
lopsided:L AA P S AY D AH D
lordship:L AO R D SH IH P
lore:L AO R
loser:L UW Z ER
lotion:L OW SH AH N
lottery:L AA T ER IY
lotus:L OW T AH S
loudly:L AW D L IY
loudspeaker:L AW D S P IY K ER
louse:L AW S
lousy:L AW Z IY
lout:L AW T
lovable:L AH V AH B AH L
lovebird:L AH V B ER D
loveless:L AH V L AH S
lovelorn:L AH V L AO R N
lowland:L OW L AH N D
lowly:L OW L IY
loyalty:L OY AH L T IY
lozenge:L AA Z AH N JH
lubricate:L UW B R AH K EY T
lucid:L UW S AH D
luckless:L AH K L AH S
lucrative:L UW K R AH T IH V
ludicrous:L UW D AH K R AH S
lug:L AH G
luggage:L AH G IH JH
lukewarm:L UW K W AO R M
lumber:L AH M B ER
luminary:L UW M AH N EH R IY
luminous:L UW M AH N AH S
lump:L AH M P
lumpy:L AH M P IY
lunacy:L UW N AH S IY
lunatic:L UW N AH T IH K
luncheon:L AH N CH AH N
lunge:L AH N JH
lupine:L UW P AY N
lurch:L ER CH
lurid:L UH R AH D
luscious:L AH SH AH S
lust:L AH S T
lusty:L AH S T IY
lute:L UW T
luxurious:L AH G ZH UH R IY AH S
luxury:L AH K SH ER IY
lynch:L IH N CH
lynx:L IH NG K S
lyre:L AY R
macabre:M AH K AA B R AH
macaroni:M AE K ER OW N IY
mace:M EY S
machete:M AH SH EH T IY
machinery:M AH SH IY N ER IY
mackerel:M AE K ER AH L
macro:M AE K R OW
madam:M AE D AH M
madden:M AE D AH N
madly:M AE D L IY
madman:M AE D M AE N
madness:M AE D N AH S
madrigal:M AE D R IH G AH L
maelstrom:M EY L S T R AH M
maestro:M AY S T R OW
magazine:M AE G AH Z IY N
magenta:M AH JH EH N T AH
maggot:M AE G AH T
magician:M AH JH IH SH AH N
magistrate:M AE JH AH S T R EY T
magma:M AE G M AH
magnate:M AE G N EY T
magnetic:M AE G N EH T IH K
magnify:M AE G N AH F AY
magnitude:M AE G N AH T UW D
magnolia:M AE G N OW L Y AH
magnum:M AE G N AH M
magpie:M AE G P AY
mahogany:M AH HH AA G AH N IY
maiden:M EY D AH N
mailbox:M EY L B AA K S
mailman:M EY L M AE N
maim:M EY M
mainland:M EY N L AE N D
mainline:M EY N L AY N
mainspring:M EY N S P R IH NG
mainstay:M EY N S T EY
mainstream:M EY N S T R IY M
maintain:M EY N T EY N
majestic:M AH JH EH S T IH K
majesty:M AE JH AH S T IY
majority:M AH JH AO R AH T IY
makeshift:M EY K SH IH F T
makeup:M EY K AH P
malady:M AE L AH D IY
malaria:M AH L EH R IY AH
malice:M AE L AH S
malign:M AH L AY N
mall:M AO L
mallard:M AE L ER D
mallet:M AE L AH T
malt:M AO L T
mammal:M AE M AH L
mammoth:M AE M AH TH
manacle:M AE N AH K AH L
manager:M AE N AH JH ER
mandate:M AE N D EY T
mandolin:M AE N D AH L IH N
mane:M EY N
manger:M EY N JH ER
mangle:M AE NG G AH L
mango:M AE NG G OW
mangy:M EY N JH IY
manhood:M AE N HH UH D
mania:M EY N IY AH
maniac:M EY N IY AE K
manicure:M AE N AH K Y UH R
manifest:M AE N AH F EH S T
manifold:M AE N AH F OW L D
manipulate:M AH N IH P Y AH L EY T
mankind:M AE N K AY N D
manly:M AE N L IY
manna:M AE N AH
mannequin:M AE N AH K AH N
manor:M AE N ER
manpower:M AE N P AW ER
mansion:M AE N SH AH N
mantel:M AE N T AH L
mantis:M AE N T AH S
mantra:M AE N T R AH
manure:M AH N UH R
manuscript:M AE N Y AH S K R IH P T
marathon:M EH R AH TH AA N
maraud:M ER AO D
march:M AA R CH
mare:M EH R
margarine:M AA R JH ER AH N
marigold:M EH R AH G OW L D
marijuana:M EH R AH W AA N AH
marina:M ER IY N AH
marine:M ER IY N
mariner:M EH R AH N ER
marital:M EH R AH T AH L
maritime:M EH R AH T AY M
marker:M AA R K ER
marmalade:M AA R M AH L EY D
maroon:M ER UW N
marquee:M AA R K IY
marriage:M EH R IH JH
marrow:M EH R OW
marshal:M AA R SH AH L
mart:M AA R T
martial:M AA R SH AH L
martyr:M AA R T ER
marvelous:M AA R V AH L AH S
mascot:M AE S K AA T
masculine:M AE S K Y AH L AH N
mash:M AE SH
mason:M EY S AH N
masonry:M EY S AH N R IY
masquerade:M AE S K ER EY D
massacre:M AE S AH K ER
massage:M AH S AA ZH
massive:M AE S IH V
mast:M AE S T
masterpiece:M AE S T ER P IY S
mastery:M AE S T ER IY
mastiff:M AE S T IH F
mat:M AE T
matchbox:M AE CH B AA K S
matchless:M AE CH L AH S
material:M AH T IH R IY AH L
maternal:M AH T ER N AH L
math:M AE TH
matinee:M AE T AH N EY
matron:M EY T R AH N
mattress:M AE T R AH S
maul:M AO L
mausoleum:M AO S AH L IY AH M
mauve:M AA V
maverick:M AE V ER IH K
maxim:M AE K S AH M
maximum:M AE K S AH M AH M
mayhem:M EY HH EH M
mayonnaise:M EY AH N EY Z
maze:M EY Z
meadowlark:M EH D OW L AA R K
meager:M IY G ER
meander:M IY AE N D ER
meaning:M IY N IH NG
meaningful:M IY N IH NG F AH L
meant:M EH N T
meantime:M IY N T AY M
meanwhile:M IY N W AY L
measles:M IY Z AH L Z
mechanic:M AH K AE N IH K
mechanism:M EH K AH N IH Z AH M
meddle:M EH D AH L
mediate:M IY D IY EY T
medic:M EH D IH K
medical:M EH D AH K AH L
medicine:M EH D AH S AH N
medieval:M EH D IY V AH L
mediocre:M IY D IY OW K ER
meditate:M EH D AH T EY T
medley:M EH D L IY
meek:M IY K
meeting:M IY T IH NG
megabyte:M EH G AH B AY T
megaton:M EH G AH T AH N
melancholy:M EH L AH N K AA L IY
mellow:M EH L OW
melodic:M AH L AA D IH K
melon:M EH L AH N
meltdown:M EH L T D AW N
membrane:M EH M B R EY N
memento:M AH M EH N T OW
memo:M EH M OW
memoir:M EH M W AA R
memorable:M EH M ER AH B AH L
memorial:M AH M AO R IY AH L
memorize:M EH M ER AY Z
menace:M EH N AH S
menagerie:M AH N AE JH ER IY
mendicant:M EH N D AH K AH N T
menial:M IY N IY AH L
mention:M EH N SH AH N
mentor:M EH N T AO R
mercantile:M ER K AH N T IY L
mercenary:M ER S AH N EH R IY
merchandise:M ER CH AH N D AY Z
merchant:M ER CH AH N T
merciful:M ER S AH F AH L
merciless:M ER S AH L AH S
mercury:M ER K Y ER IY
merely:M IH R L IY
meridian:M ER IH D IY AH N
meringue:M ER AE NG
merit:M EH R AH T
mermaid:M ER M EY D
merriment:M EH R IY M AH N T
mesa:M EY S AH
mesmerize:M EH Z M ER AY Z
messenger:M EH S AH N JH ER
messiah:M AH S AY AH
messy:M EH S IY
metabolic:M EH T AH B AA L IH K
metallic:M AH T AE L IH K
metaphor:M EH T AH F AO R
metric:M EH T R IH K
metropolis:M AH T R AA P AH L AH S
mettle:M EH T AH L
mew:M Y UW
mica:M AY K AH
micro:M AY K R OW
microbe:M AY K R OW B
microphone:M AY K R AH F OW N
microscope:M AY K R AH S K OW P
midday:M IH D D EY
midge:M IH JH
midget:M IH JH AH T
midriff:M IH D R IH F
midterm:M IH D T ER M
midway:M IH D W EY
midwife:M IH D W AY F
mien:M IY N
mightily:M AY T AH L IY
migraine:M AY G R EY N
migrate:M AY G R EY T
mileage:M AY L AH JH
milestone:M AY L S T OW N
militant:M IH L AH T AH N T
military:M IH L AH T EH R IY
militia:M AH L IH SH AH
milkman:M IH L K M AE N
milky:M IH L K IY
millennium:M AH L EH N IY AH M
miller:M IH L ER
millet:M IH L AH T
milligram:M IH L AH G R AE M
millimeter:M IH L AH M IY T ER
millstone:M IH L S T OW N
mime:M AY M
mimic:M IH M IH K
mince:M IH N S
mindful:M AY N D F AH L
mindless:M AY N D L AH S
miner:M AY N ER
mingle:M IH NG G AH L
miniature:M IH N IY AH CH ER
minimal:M IH N AH M AH L
minimize:M IH N AH M AY Z
minimum:M IH N AH M AH M
minion:M IH N Y AH N
minister:M IH N AH S T ER
ministry:M IH N AH S T R IY
mink:M IH NG K
minnow:M IH N OW
minstrel:M IH N S T R AH L
minuet:M IH N Y UW EH T
mirage:M ER AA ZH
mire:M AY R
mirthful:M ER TH F AH L
misbehave:M IH S B IH HH EY V
miscarry:M IH S K EH R IY
mischief:M IH S CH AH F
misconduct:M IH S K AA N D AH K T
miser:M AY Z ER
miserable:M IH Z ER AH B AH L
misery:M IH Z ER IY
misfit:M IH S F IH T
misfortune:M IH S F AO R CH AH N
misgiving:M IH S G IH V IH NG
misguide:M IH S G AY D
mishap:M IH S HH AE P
misjudge:M IH S JH AH JH
mislay:M IH S L EY
mislead:M IH S L IY D
mismatch:M IH S M AE CH
misplace:M IH S P L EY S
misprint:M IH S P R IH N T
missile:M IH S AH L
mission:M IH SH AH N
missive:M IH S IH V
mistreat:M IH S T R IY T
mistress:M IH S T R AH S
mistrust:M IH S T R AH S T
misty:M IH S T IY
misunderstand:M IH S AH N D ER S T AE N D
misuse:M IH S Y UW Z
mite:M AY T
mitigate:M IH T AH G EY T
mitten:M IH T AH N
mixer:M IH K S ER
mixture:M IH K S CH ER
moat:M OW T
mob:M AA B
mobility:M OW B IH L AH T IY
mobilize:M OW B AH L AY Z
moccasin:M AA K AH S AH N
mockery:M AA K ER IY
modem:M OW D AH M
moderate:M AA D ER EY T
modernize:M AA D ER N AY Z
modesty:M AA D AH S T IY
modify:M AA D AH F AY
module:M AA JH UW L
mogul:M OW G AH L
moisture:M OY S CH ER
molar:M OW L ER
molasses:M AH L AE S AH Z
mold:M OW L D
mole:M OW L
molecule:M AA L AH K Y UW L
molest:M AH L EH S T
mollify:M AA L AH F AY
molten:M OW L T AH N
momentary:M OW M AH N T EH R IY
momentum:M OW M EH N T AH M
monarch:M AA N ER K
monastery:M AA N AH S T EH R IY
monetary:M AA N AH T EH R IY
mongrel:M AA NG G R AH L
monocle:M AA N AH K AH L
monogram:M AA N AH G R AE M
monolith:M AA N AH L IH TH
monologue:M AA N AH L AO G
monopoly:M AH N AA P AH L IY
monotone:M AA N AH T OW N
monsoon:M AA N S UW N
monster:M AA N S T ER
monstrous:M AA N S T R AH S
montage:M AA N T AA ZH
monthly:M AH N TH L IY
monument:M AA N Y AH M AH N T
moody:M UW D IY
moonbeam:M UW N B IY M
moose:M UW S
mop:M AA P
mope:M OW P
morale:M ER AE L
morality:M ER AE L AH T IY
morass:M ER AE S
morbid:M AO R B AH D
moreover:M AO R OW V ER
morgue:M AO R G
morn:M AO R N
moron:M AO R AA N
morose:M ER OW S
morph:M AO R F
morsel:M AO R S AH L
mortar:M AO R T ER
mortgage:M AO R G IH JH
mortify:M AO R T AH F AY
mosaic:M OW Z EY IH K
mosque:M AA S K
mosquito:M AH S K IY T OW
mossy:M AO S IY
motel:M OW T EH L
moth:M AO TH
motivate:M OW T AH V EY T
motley:M AA T L IY
motorist:M OW T ER AH S T
mottle:M AA T AH L
motto:M AA T OW
mound:M AW N D
mouthful:M AW TH F UH L
movable:M UW V AH B AH L
movement:M UW V M AH N T
mover:M UW V ER
mow:M OW
mucus:M Y UW K AH S
muddle:M AH D AH L
muddy:M AH D IY
muff:M AH F
muffin:M AH F AH N
muffle:M AH F AH L
muffler:M AH F L ER
muggy:M AH G IY
mulberry:M AH L B EH R IY
mulch:M AH L CH
mullet:M AH L AH T
multiple:M AH L T AH P AH L
multitude:M AH L T AH T UW D
mummy:M AH M IY
mumps:M AH M P S
munch:M AH N CH
mundane:M AH N D EY N
municipal:M Y UW N IH S AH P AH L
munition:M Y UW N IH SH AH N
mural:M Y UH R AH L
murky:M ER K IY
muscular:M AH S K Y AH L ER
muse:M Y UW Z
mushroom:M AH SH R UW M
musical:M Y UW Z IH K AH L
musician:M Y UW Z IH SH AH N
musk:M AH S K
musket:M AH S K AH T
muslin:M AH Z L AH N
mussel:M AH S AH L
mustang:M AH S T AE NG
mustard:M AH S T ER D
muster:M AH S T ER
musty:M AH S T IY
mutant:M Y UW T AH N T
mutate:M Y UW T EY T
mutilate:M Y UW T AH L EY T
mutiny:M Y UW T AH N IY
mutter:M AH T ER
mutton:M AH T AH N
muzzle:M AH Z AH L
myriad:M IH R IY AH D
myrrh:M ER
myrtle:M ER T AH L
mystic:M IH S T IH K
mystify:M IH S T AH F AY
mythic:M IH TH IH K
mythology:M IH TH AA L AH JH IY
nab:N AE B
nag:N AE G
naive:N AY IY V
naked:N EY K AH D
nameless:N EY M L AH S
namely:N EY M L IY
nap:N AE P
nape:N EY P
napkin:N AE P K AH N
narcotic:N AA R K AA T IH K
narrate:N EH R EY T
narrative:N EH R AH T IH V
nascent:N AE S AH N T
nasty:N AE S T IY
natal:N EY T AH L
national:N AE SH AH N AH L
nativity:N AH T IH V AH T IY
natural:N AE CH ER AH L
naught:N AO T
naughty:N AO T IY
nausea:N AO Z IY AH
nautical:N AO T IH K AH L
naval:N EY V AH L
nave:N EY V
navel:N EY V AH L
navy:N EY V IY
nearby:N IH R B AY
nearest:N IH R AH S T
neatly:N IY T L IY
necessary:N EH S AH S EH R IY
necessity:N AH S EH S AH T IY
necklace:N EH K L AH S
necktie:N EH K T AY
nectar:N EH K T ER
needy:N IY D IY
negate:N IH G EY T
negative:N EH G AH T IH V
neighbor:N EY B ER
neigh:N EY
nemesis:N EH M AH S AH S
nephew:N EH F Y UW
neptune:N EH P T UW N
nervous:N ER V AH S
nestle:N EH S AH L
nettle:N EH T AH L
network:N EH T W ER K
neuron:N UH R AA N
neutral:N UW T R AH L
neutron:N UW T R AA N
newcomer:N UW K AH M ER
newly:N UW L IY
newsstand:N UW Z S T AE N D
newt:N UW T
nexus:N EH K S AH S
nibble:N IH B AH L
niche:N IH CH
nick:N IH K
nickel:N IH K AH L
nickname:N IH K N EY M
niece:N IY S
nifty:N IH F T IY
nightfall:N AY T F AO L
nightgown:N AY T G AW N
nightmare:N AY T M EH R
nimble:N IH M B AH L
nimbus:N IH M B AH S
nineteen:N AY N T IY N
ninety:N AY N T IY
ninth:N AY N TH
nip:N IH P
nipple:N IH P AH L
nitrate:N AY T R EY T
nitrogen:N AY T R AH JH AH N
noah:N OW AH
nobility:N OW B IH L AH T IY
nobody:N OW B AA D IY
nocturnal:N AA K T ER N AH L
nodule:N AA JH UW L
noisy:N OY Z IY
nomad:N OW M AE D
nominal:N AA M AH N AH L
nominate:N AA M AH N EY T
nonchalant:N AA N SH AH L AA N T
nonetheless:N AH N DH AH L EH S
nonsense:N AA N S EH N S
noodle:N UW D AH L
nook:N UH K
noose:N UW S
northern:N AO R DH ER N
nostalgia:N AH S T AE L JH AH
nostril:N AA S T R AH L
nosy:N OW Z IY
notable:N OW T AH B AH L
notch:N AA CH
notebook:N OW T B UH K
notify:N OW T AH F AY
notorious:N OW T AO R IY AH S
nourish:N ER IH SH
novelty:N AA V AH L T IY
november:N OW V EH M B ER
novice:N AA V AH S
nowadays:N AW AH D EY Z
nozzle:N AA Z AH L
nuance:N UW AA N S
nucleus:N UW K L IY AH S
nude:N UW D
nudge:N AH JH
nugget:N AH G AH T
nuisance:N UW S AH N S
numb:N AH M
numeral:N UW M ER AH L
numerous:N UW M ER AH S
nun:N AH N
nuptial:N AH P SH AH L
nursery:N ER S ER IY
nurture:N ER CH ER
nutmeg:N AH T M EH G
nutrient:N UW T R IY AH N T
nutrition:N UW T R IH SH AH N
nutshell:N AH T SH EH L
nuzzle:N AH Z AH L
nylon:N AY L AA N
nymph:N IH M F
oaf:OW F
oaken:OW K AH N
oat:OW T
oatmeal:OW T M IY L
obedient:OW B IY D IY AH N T
obelisk:AA B AH L IH S K
obese:OW B IY S
obituary:OW B IH CH UW EH R IY
oblige:AH B L AY JH
oblique:OW B L IY K
obliterate:AH B L IH T ER EY T
oblivion:AH B L IH V IY AH N
oblong:AA B L AO NG
obnoxious:AA B N AA K SH AH S
oboe:OW B OW
obscene:AA B S IY N
obscure:AH B S K Y UH R
observant:AH B Z ER V AH N T
obsess:AH B S EH S
obsidian:AH B S IH D IY AH N
obsolete:AA B S AH L IY T
obstacle:AA B S T AH K AH L
obstinate:AA B S T AH N AH T
obstruct:AH B S T R AH K T
occult:AH K AH L T
occupant:AA K Y AH P AH N T
occupy:AA K Y AH P AY
occur:AH K ER
octane:AA K T EY N
octet:AA K T EH T
october:AA K T OW B ER
octopus:AA K T AH P AH S
ocular:AA K Y AH L ER
oddball:AA D B AO L
oddity:AA D AH T IY
ode:OW D
odious:OW D IY AH S
odyssey:AA D AH S IY
offense:AH F EH N S
official:AH F IH SH AH L
offset:AO F S EH T
offshore:AO F SH AO R
offspring:AO F S P R IH NG
ogle:OW G AH L
ogre:OW G ER
oily:OY L IY
ointment:OY N T M AH N T
okra:OW K R AH
olden:OW L D AH N
oleander:OW L IY AE N D ER
oligarch:AA L AH G AA R K
omelet:AA M L AH T
ominous:AA M AH N AH S
omission:OW M IH SH AH N
omnibus:AA M N AH B AH S
onboard:AA N B AO R D
oncoming:AA N K AH M IH NG
onlooker:AA N L UH K ER
onrush:AA N R AH SH
onslaught:AA N S L AO T
onward:AA N W ER D
onyx:AA N IH K S
ooze:UW Z
opal:OW P AH L
opaque:OW P EY K
opener:OW P AH N ER
openly:OW P AH N L IY
operatic:AA P ER AE T IH K
opiate:OW P IY AH T
opossum:AH P AA S AH M
opponent:AH P OW N AH N T
opportune:AA P ER T UW N
opposite:AA P AH Z AH T
oppress:AH P R EH S
optical:AA P T IH K AH L
optimist:AA P T AH M AH S T
optimum:AA P T AH M AH M
opulent:AA P Y AH L AH N T
oracle:AO R AH K AH L
orate:AO R EY T
oration:AO R EY SH AH N
orator:AO R AH T ER
orbital:AO R B AH T AH L
orchestra:AO R K AH S T R AH
orchid:AO R K AH D
ordain:AO R D EY N
ordeal:AO R D IY L
orderly:AO R D ER L IY
ordinance:AO R D AH N AH N S
ordinary:AO R D AH N EH R IY
ore:AO R
oregano:ER EH G AH N OW
organic:AO R G AE N IH K
organism:AO R G AH N IH Z AH M
organize:AO R G AH N AY Z
orgy:AO R JH IY
origami:AO R AH G AA M IY
original:ER IH JH AH N AH L
oriole:AO R IY OW L
ornament:AO R N AH M AH N T
ornate:AO R N EY T
ornery:AO R N ER IY
orphan:AO R F AH N
orthodox:AO R TH AH D AA K S
oscillate:AA S AH L EY T
osprey:AA S P R IY
ostrich:AO S T R IH CH
otherwise:AH DH ER W AY Z
otter:AA T ER
ouch:AW CH
ounce:AW N S
oust:AW S T
outbreak:AW T B R EY K
outburst:AW T B ER S T
outcast:AW T K AE S T
outcome:AW T K AH M
outcry:AW T K R AY
outdo:AW T D UW
outdoor:AW T D AO R
outfit:AW T F IH T
outgoing:AW T G OW IH NG
outgrow:AW T G R OW
outing:AW T IH NG
outlaw:AW T L AO
outlay:AW T L EY
outlet:AW T L EH T
outline:AW T L AY N
outlook:AW T L UH K
outlying:AW T L AY IH NG
outpost:AW T P OW S T
outrage:AW T R EY JH
outright:AW T R AY T
outset:AW T S EH T
outskirt:AW T S K ER T
outsmart:AW T S M AA R T
outward:AW T W ER D
outwit:AW T W IH T
ovation:OW V EY SH AH N
overboard:OW V ER B AO R D
overcast:OW V ER K AE S T
overcome:OW V ER K AH M
overdo:OW V ER D UW
overdose:OW V ER D OW S
overdue:OW V ER D UW
overflow:OW V ER F L OW
overhaul:OW V ER HH AO L
overhead:OW V ER HH EH D
overhear:OW V ER HH IH R
overjoyed:OW V ER JH OY D
overlap:OW V ER L AE P
overlook:OW V ER L UH K
overnight:OW V ER N AY T
overpass:OW V ER P AE S
overpower:OW V ER P AW ER
overrate:OW V ER R EY T
override:OW V ER R AY D
overrule:OW V ER R UW L
overrun:OW V ER R AH N
oversee:OW V ER S IY
oversight:OW V ER S AY T
overtake:OW V ER T EY K
overthrow:OW V ER TH R OW
overtime:OW V ER T AY M
overtone:OW V ER T OW N
overture:OW V ER CH ER
overturn:OW V ER T ER N
overweight:OW V ER W EY T
overwhelm:OW V ER W EH L M
ovum:OW V AH M
owlet:AW L AH T
ox:AA K S
oxide:AA K S AY D
oxidize:AA K S AH D AY Z
oyster:OY S T ER
pacify:P AE S AH F AY
pack:P AE K
package:P AE K AH JH
packet:P AE K AH T
pact:P AE K T
paddle:P AE D AH L
paddock:P AE D AH K
padlock:P AE D L AA K
pagan:P EY G AH N
pageant:P AE JH AH N T
pagoda:P AH G OW D AH
pail:P EY L
painful:P EY N F AH L
painless:P EY N L AH S
painter:P EY N T ER
pal:P AE L
palate:P AE L AH T
palatial:P AH L EY SH AH L
palaver:P AH L AE V ER
pale:P EY L
palette:P AE L AH T
pallid:P AE L AH D
palliative:P AE L IY AH T IH V
palmetto:P AE L M EH T OW
palpable:P AE L P AH B AH L
palpitate:P AE L P AH T EY T
palsy:P AO L Z IY
paltry:P AO L T R IY
pamper:P AE M P ER
pamphlet:P AE M F L AH T
pancake:P AE N K EY K
pancreas:P AE NG K R IY AH S
panda:P AE N D AH
pandemonium:P AE N D AH M OW N IY AH M
pander:P AE N D ER
pane:P EY N
panther:P AE N TH ER
pantomime:P AE N T AH M AY M
pantry:P AE N T R IY
pants:P AE N T S
papa:P AA P AH
papaya:P AH P AY AH
paperback:P EY P ER B AE K
papoose:P AH P UW S
paprika:P AH P R IY K AH
papyrus:P AH P AY R AH S
parable:P EH R AH B AH L
parachute:P EH R AH SH UW T
paradigm:P EH R AH D AY M
paradise:P EH R AH D AY S
paradox:P EH R AH D AA K S
paragon:P EH R AH G AA N
paragraph:P EH R AH G R AE F
parakeet:P EH R AH K IY T
parallel:P EH R AH L EH L
paralyze:P EH R AH L AY Z
paramount:P EH R AH M AW N T
paranoia:P EH R AH N OY AH
parasite:P EH R AH S AY T
parasol:P EH R AH S AO L
parch:P AA R CH
parchment:P AA R CH M AH N T
pare:P EH R
parental:P ER EH N T AH L
pariah:P ER AY AH
parish:P EH R IH SH
parity:P EH R AH T IY
parka:P AA R K AH
parkway:P AA R K W EY
parley:P AA R L IY
parliament:P AA R L AH M AH N T
parlor:P AA R L ER
parody:P EH R AH D IY
parole:P ER OW L
parakeet:P EH R AH K IY T
parrot:P EH R AH T
parry:P EH R IY
parse:P AA R S
parsley:P AA R S L IY
parsnip:P AA R S N IH P
parson:P AA R S AH N
partake:P AA R T EY K
partial:P AA R SH AH L
particle:P AA R T AH K AH L
partisan:P AA R T AH Z AH N
partition:P AA R T IH SH AH N
partner:P AA R T N ER
partridge:P AA R T R IH JH
passable:P AE S AH B AH L
passbook:P AE S B UH K
passenger:P AE S AH N JH ER
passion:P AE SH AH N
passive:P AE S IH V
passport:P AE S P AO R T
password:P AE S W ER D
pasta:P AA S T AH
pastel:P AE S T EH L
pastime:P AE S T AY M
pastor:P AE S T ER
pastoral:P AE S T ER AH L
pastry:P EY S T R IY
pasture:P AE S CH ER
patchwork:P AE CH W ER K
pate:P EY T
patent:P AE T AH N T
paternal:P AH T ER N AH L
pathetic:P AH TH EH T IH K
pathos:P EY TH AA S
pathway:P AE TH W EY
patio:P AE T IY OW
patriarch:P EY T R IY AA R K
patriot:P EY T R IY AH T
patron:P EY T R AH N
patter:P AE T ER
paunch:P AO N CH
pauper:P AO P ER
pavilion:P AH V IH L Y AH N
pawn:P AO N
payback:P EY B AE K
paycheck:P EY CH EH K
payload:P EY L OW D
payment:P EY M AH N T
payoff:P EY AO F
payroll:P EY R OW L
pea:P IY
peaceful:P IY S F AH L
peach:P IY CH
peacock:P IY K AA K
peaked:P IY K T
peal:P IY L
peanut:P IY N AH T
pear:P EH R
pebble:P EH B AH L
pecan:P IH K AA N
peck:P EH K
peculiar:P IH K Y UW L Y ER
pedagogue:P EH D AH G AO G
pedestal:P EH D AH S T AH L
pedestrian:P AH D EH S T R IY AH N
pedigree:P EH D AH G R IY
pedlar:P EH D L ER
peep:P IY P
peerage:P IH R IH JH
peerless:P IH R L AH S
peg:P EH G
pelican:P EH L AH K AH N
pellet:P EH L AH T
pelt:P EH L T
pelvis:P EH L V AH S
penal:P IY N AH L
penalty:P EH N AH L T IY
penance:P EH N AH N S
penchant:P EH N CH AH N T
pendant:P EH N D AH N T
pending:P EH N D IH NG
pendulum:P EH N JH AH L AH M
penetrate:P EH N AH T R EY T
penguin:P EH NG G W AH N
peninsula:P AH N IH N S AH L AH
penitent:P EH N AH T AH N T
pennant:P EH N AH N T
penniless:P EH N IY L AH S
pension:P EH N SH AH N
pensive:P EH N S IH V
pentagon:P EH N T AH G AA N
penthouse:P EH N T HH AW S
peony:P IY AH N IY
pep:P EH P
perceive:P ER S IY V
perch:P ER CH
percolate:P ER K AH L EY T
percussion:P ER K AH SH AH N
perennial:P ER EH N IY AH L
perfect:P ER F IH K T
perfidy:P ER F AH D IY
perfume:P ER F Y UW M
peril:P EH R AH L
perilous:P EH R AH L AH S
perimeter:P ER IH M AH T ER
periodic:P IH R IY AA D IH K
periscope:P EH R AH S K OW P
perjure:P ER JH ER
perk:P ER K
perky:P ER K IY
permanent:P ER M AH N AH N T
permeate:P ER M IY EY T
permissible:P ER M IH S AH B AH L
peroxide:P ER AA K S AY D
perpetual:P ER P EH CH UW AH L
perplex:P ER P L EH K S
persecute:P ER S AH K Y UW T
persevere:P ER S AH V IH R
persist:P ER S IH S T
persona:P ER S OW N AH
personal:P ER S AH N AH L
personnel:P ER S AH N EH L
perspective:P ER S P EH K T IH V
perspire:P ER S P AY R
persuade:P ER S W EY D
pert:P ER T
pertain:P ER T EY N
perturb:P ER T ER B
peruse:P ER UW Z
pervade:P ER V EY D
perverse:P ER V ER S
pervert:P ER V ER T
pessimist:P EH S AH M AH S T
pest:P EH S T
pester:P EH S T ER
pestle:P EH S AH L
petition:P AH T IH SH AH N
petrify:P EH T R AH F AY
petrol:P EH T R AH L
petroleum:P AH T R OW L IY AH M
petticoat:P EH T IY K OW T
petty:P EH T IY
petulant:P EH CH AH L AH N T
pew:P Y UW
pewter:P Y UW T ER
phalanx:F EY L AE NG K S
pharaoh:F EH R OW
pharmacy:F AA R M AH S IY
pharynx:F EH R IH NG K S
pheasant:F EH Z AH N T
phenomenon:F AH N AA M AH N AA N
phial:F AY AH L
philanthropy:F AH L AE N TH R AH P IY
philosophy:F AH L AA S AH F IY
phlegm:F L EH M
phobia:F OW B IY AH
phoenix:F IY N IH K S
phonetic:F AH N EH T IH K
phony:F OW N IY
phosphorus:F AA S F ER AH S
photon:F OW T AA N
physical:F IH Z IH K AH L
physician:F AH Z IH SH AH N
physique:F AH Z IY K
pianist:P IY AE N AH S T
piazza:P IY AA T S AH
piccolo:P IH K AH L OW
picket:P IH K AH T
pickle:P IH K AH L
picnic:P IH K N IH K
pictorial:P IH K T AO R IY AH L
picturesque:P IH K CH ER EH S K
pidgin:P IH JH AH N
pier:P IH R
piercing:P IH R S IH NG
piety:P AY AH T IY
pigeon:P IH JH AH N
pigment:P IH G M AH N T
pigmy:P IH G M IY
pigtail:P IH G T EY L
pilfer:P IH L F ER
pilgrim:P IH L G R AH M
pillage:P IH L IH JH
pillory:P IH L ER IY
pimple:P IH M P AH L
pinafore:P IH N AH F AO R
pincers:P IH N S ER Z
pineapple:P AY N AE P AH L
ping:P IH NG
pinion:P IH N Y AH N
pinnacle:P IH N AH K AH L
pinpoint:P IH N P OY N T
pinto:P IH N T OW
pious:P AY AH S
pipeline:P AY P L AY N
piper:P AY P ER
pique:P IY K
piracy:P AY R AH S IY
pirate:P AY R AH T
piston:P IH S T AH N
pitcher:P IH CH ER
pitchfork:P IH CH F AO R K
piteous:P IH T IY AH S
pitfall:P IH T F AO L
pith:P IH TH
pitiful:P IH T IH F AH L
pittance:P IH T AH N S
pivot:P IH V AH T
pixie:P IH K S IY
pizza:P IY T S AH
placard:P L AE K AA R D
placate:P L EY K EY T
placebo:P L AH S IY B OW
placid:P L AE S AH D
plagiarize:P L EY JH ER AY Z
plaid:P L AE D
plainly:P L EY N L IY
plaintiff:P L EY N T AH F
plaintive:P L EY N T IH V
plait:P L EY T
planetary:P L AE N AH T EH R IY
plankton:P L AE NG K T AH N
planner:P L AE N ER
plaque:P L AE K
plaster:P L AE S T ER
plastic:P L AE S T IH K
plateau:P L AE T OW
platter:P L AE T ER
plausible:P L AO Z AH B AH L
playback:P L EY B AE K
playful:P L EY F AH L
playground:P L EY G R AW N D
playmate:P L EY M EY T
playoff:P L EY AO F
playwright:P L EY R AY T
plaza:P L AA Z AH
pleasant:P L EH Z AH N T
pleat:P L IY T
plebeian:P L AH B IY AH N
plenary:P L EH N ER IY
plentiful:P L EH N T IH F AH L
plethora:P L EH TH ER AH
pliable:P L AY AH B AH L
pliant:P L AY AH N T
pliers:P L AY ER Z
plight:P L AY T
plod:P L AA D
plop:P L AA P
plover:P L AH V ER
ploy:P L OY
plumage:P L UW M AH JH
plumb:P L AH M
plumber:P L AH M ER
plump:P L AH M P
plunder:P L AH N D ER
plunk:P L AH NG K
plural:P L UH R AH L
plush:P L AH SH
poach:P OW CH
pock:P AA K
pod:P AA D
podium:P OW D IY AH M
poetic:P OW EH T IH K
poetry:P OW AH T R IY
poignant:P OY N Y AH N T
pointer:P OY N T ER
pointless:P OY N T L AH S
poised:P OY Z D
poisonous:P OY Z AH N AH S
poke:P OW K
poker:P OW K ER
polka:P OW L K AH
pollen:P AA L AH N
pollute:P AH L UW T
polo:P OW L OW
polonium:P AH L OW N IY AH M
polygon:P AA L IY G AA N
polyphony:P AH L IH F AH N IY
pomp:P AA M P
pompous:P AA M P AH S
poncho:P AA N CH OW
ponderous:P AA N D ER AH S
pontiff:P AA N T AH F
poodle:P UW D AH L
popcorn:P AA P K AO R N
pope:P OW P
poplar:P AA P L ER
poplin:P AA P L AH N
poppy:P AA P IY
populace:P AA P Y AH L AH S
populous:P AA P Y AH L AH S
porcelain:P AO R S AH L AH N
porcupine:P AO R K Y AH P AY N
pore:P AO R
pork:P AO R K
porous:P AO R AH S
porpoise:P AO R P AH S
porridge:P AO R IH JH
portable:P AO R T AH B AH L
portend:P AO R T EH N D
portent:P AO R T EH N T
porter:P AO R T ER
portfolio:P AO R T F OW L IY OW
porthole:P AO R T HH OW L
portico:P AO R T IH K OW
portrait:P AO R T R AH T
portray:P AO R T R EY
pose:P OW Z
posit:P AA Z AH T
positive:P AA Z AH T IH V
posse:P AA S IY
possess:P AH Z EH S
possum:P AA S AH M
postal:P OW S T AH L
poster:P OW S T ER
postpone:P OW S T P OW N
posture:P AA S CH ER
potent:P OW T AH N T
potential:P AH T EH N SH AH L
potion:P OW SH AH N
pottery:P AA T ER IY
poultry:P OW L T R IY
pounce:P AW N S
pout:P AW T
poverty:P AA V ER T IY
powerful:P AW ER F AH L
practical:P R AE K T IH K AH L
practice:P R AE K T AH S
prairie:P R EH R IY
prance:P R AE N S
prank:P R AE NG K
prattle:P R AE T AH L
prawn:P R AO N
preacher:P R IY CH ER
preamble:P R IY AE M B AH L
precarious:P R IH K EH R IY AH S
precaution:P R IY K AO SH AH N
precede:P R IH S IY D
precept:P R IY S EH P T
precinct:P R IY S IH NG K T
precious:P R EH SH AH S
precipice:P R EH S AH P AH S
precise:P R IH S AY S
preclude:P R IH K L UW D
predator:P R EH D AH T ER
preface:P R EH F AH S
prefect:P R IY F EH K T
prefix:P R IY F IH K S
pregnant:P R EH G N AH N T
prejudice:P R EH JH AH D AH S
prelude:P R EY L UW D
premier:P R AH M IH R
premise:P R EH M AH S
premium:P R IY M IY AH M
prepaid:P R IY P EY D
prep:P R EH P
presage:P R EH S IH JH
prescribe:P R AH S K R AY B
presence:P R EH Z AH N S
preside:P R AH Z AY D
presume:P R IH Z UW M
pretend:P R IY T EH N D
pretense:P R IY T EH N S
pretext:P R IY T EH K S T
prevalent:P R EH V AH L AH N T
previous:P R IY V IY AH S
prey:P R EY
priceless:P R AY S L AH S
prick:P R IH K
prickle:P R IH K AH L
prim:P R IH M
primal:P R AY M AH L
primate:P R AY M EY T
primer:P R AY M ER
primitive:P R IH M AH T IH V
princess:P R IH N S EH S
principal:P R IH N S AH P AH L
principle:P R IH N S AH P AH L
printer:P R IH N T ER
priority:P R AY AO R AH T IY
prisoner:P R IH Z AH N ER
privacy:P R AY V AH S IY
privilege:P R IH V L AH JH
privy:P R IH V IY
probable:P R AA B AH B AH L
probe:P R OW B
proclaim:P R OW K L EY M
procure:P R AH K Y UH R
prod:P R AA D
prodigal:P R AA D AH G AH L
prodigy:P R AA D AH JH IY
profane:P R OW F EY N
profess:P R AH F EH S
profile:P R OW F AY L
profit:P R AA F AH T
profound:P R AH F AW N D
profuse:P R AH F Y UW S
progeny:P R AA JH AH N IY
progress:P R AA G R EH S
prohibit:P R OW HH IH B AH T
prologue:P R OW L AO G
prolong:P R AH L AO NG
promenade:P R AA M AH N AA D
prominent:P R AA M AH N AH N T
promote:P R AH M OW T
promptly:P R AA M P T L IY
prong:P R AO NG
pronoun:P R OW N AW N
pronounce:P R AH N AW N S
prop:P R AA P
propagate:P R AA P AH G EY T
propel:P R AH P EH L
property:P R AA P ER T IY
prophecy:P R AA F AH S IY
prophesy:P R AA F AH S AY
propose:P R AH P OW Z
proprietor:P R AH P R AY AH T ER
prose:P R OW Z
prosecute:P R AA S AH K Y UW T
prospect:P R AA S P EH K T
prosper:P R AA S P ER
prostrate:P R AA S T R EY T
protein:P R OW T IY N
protocol:P R OW T AH K AA L
protrude:P R OW T R UW D
proudly:P R AW D L IY
proverb:P R AA V ER B
province:P R AA V AH N S
provoke:P R AH V OW K
prow:P R AW
prowess:P R AW AH S
prowl:P R AW L
proxy:P R AA K S IY
prude:P R UW D
prudent:P R UW D AH N T
prune:P R UW N
pry:P R AY
psalm:S AA M
psyche:S AY K IY
publicity:P AH B L IH S AH T IY
pucker:P AH K ER
pudding:P UH D IH NG
puddle:P AH D AH L
puff:P AH F
pug:P AH G
pulp:P AH L P
pulpit:P UH L P AH T
pulsate:P AH L S EY T
puma:P UW M AH
pumice:P AH M AH S
pummel:P AH M AH L
pumpkin:P AH M P K IH N
pun:P AH N
punctual:P AH NG K CH UW AH L
puncture:P AH NG K CH ER
pungent:P AH N JH AH N T
punish:P AH N IH SH
punk:P AH NG K
punt:P AH N T
puny:P Y UW N IY
puppet:P AH P AH T
purchase:P ER CH AH S
purely:P Y UH R L IY
purify:P Y UH R AH F AY
puritan:P Y UH R AH T AH N
purity:P Y UH R AH T IY
purl:P ER L
purport:P ER P AO R T
purr:P ER
pursuit:P ER S UW T
pushy:P UH SH IY
putrid:P Y UW T R AH D
putt:P AH T
putty:P AH T IY
pygmy:P IH G M IY
pyramid:P IH R AH M IH D
pyre:P AY R
python:P AY TH AA N
quack:K W AE K
quad:K W AA D
quaff:K W AA F
quagmire:K W AE G M AY R
quail:K W EY L
qualify:K W AA L AH F AY
qualm:K W AA M
quandary:K W AA N D R IY
quantity:K W AA N T AH T IY
quarantine:K W AO R AH N T IY N
quarrel:K W AO R AH L
quarry:K W AO R IY
quart:K W AO R T
quarter:K W AO R T ER
quartz:K W AO R T S
quash:K W AA SH
quaver:K W EY V ER
quay:K IY
queasy:K W IY Z IY
quench:K W EH N CH
querulous:K W EH R AH L AH S
quibble:K W IH B AH L
quicken:K W IH K AH N
quicksand:K W IH K S AE N D
quietly:K W AY AH T L IY
quill:K W IH L
quince:K W IH N S
quintet:K W IH N T EH T
quip:K W IH P
quirk:K W ER K
quittance:K W IH T AH N S
quorum:K W AO R AH M
quota:K W OW T AH
radiance:R EY D IY AH N S
radiate:R EY D IY EY T
radical:R AE D IH K AH L
radish:R AE D IH SH
radium:R EY D IY AH M
raft:R AE F T
rafter:R AE F T ER
rag:R AE G
ragged:R AE G AH D
ragtime:R AE G T AY M
raider:R EY D ER
railing:R EY L IH NG
railroad:R EY L R OW D
railway:R EY L W EY
raincoat:R EY N K OW T
raindrop:R EY N D R AA P
rainfall:R EY N F AO L
rainy:R EY N IY
raisin:R EY Z AH N
ram:R AE M
ramble:R AE M B AH L
ramp:R AE M P
rampage:R AE M P EY JH
rampant:R AE M P AH N T
rampart:R AE M P AA R T
ramrod:R AE M R AA D
rancid:R AE N S AH D
rancor:R AE NG K ER
ranger:R EY N JH ER
rankle:R AE NG K AH L
ransack:R AE N S AE K
ransom:R AE N S AH M
rant:R AE N T
rap:R AE P
rapids:R AE P AH D Z
rapier:R EY P IY ER
rapt:R AE P T
rapture:R AE P CH ER
rarely:R EH R L IY
rarity:R EH R AH T IY
rascal:R AE S K AH L
rash:R AE SH
rasp:R AE S P
raspberry:R AE Z B EH R IY
ratchet:R AE CH AH T
ratify:R AE T AH F AY
rating:R EY T IH NG
ration:R AE SH AH N
rational:R AE SH AH N AH L
rattle:R AE T AH L
raucous:R AO K AH S
ravage:R AE V IH JH
rave:R EY V
raven:R EY V AH N
ravenous:R AE V AH N AH S
ravine:R AH V IY N
ravish:R AE V IH SH
rawhide:R AO HH AY D
razor:R EY Z ER
reactive:R IY AE K T IH V
reader:R IY D ER
readily:R EH D AH L IY
readout:R IY D AW T
realize:R IY AH L AY Z
really:R IH L IY
realty:R IY AH L T IY
ream:R IY M
reaper:R IY P ER
reappear:R IY AH P IH R
reason:R IY Z AH N
rebellion:R IH B EH L Y AH N
rebound:R IY B AW N D
rebuff:R IH B AH F
rebuild:R IY B IH L D
rebuke:R IH B Y UW K
rebut:R IH B AH T
recede:R IH S IY D
receipt:R IH S IY T
recess:R IY S EH S
recipe:R EH S AH P IY
recite:R IH S AY T
reckless:R EH K L AH S
reckon:R EH K AH N
reclaim:R IH K L EY M
recline:R IH K L AY N
recluse:R EH K L UW S
recognize:R EH K AH G N AY Z
recoil:R IH K OY L
recollect:R EH K AH L EH K T
recommend:R EH K AH M EH N D
reconcile:R EH K AH N S AY L
recon:R IY K AA N
recorder:R IH K AO R D ER
recount:R IY K AW N T
recoup:R IH K UW P
recreate:R IY K R IY EY T
recruit:R IH K R UW T
rectify:R EH K T AH F AY
rector:R EH K T ER
recur:R IH K ER
redden:R EH D AH N
redeem:R IH D IY M
redwood:R EH D W UH D
refer:R IH F ER
refill:R IY F IH L
refine:R IH F AY N
reflex:R IY F L EH K S
refrain:R IH F R EY N
refresh:R IH F R EH SH
refuge:R EH F Y UW JH
refund:R IY F AH N D
refusal:R IH F Y UW Z AH L
regal:R IY G AH L
regale:R IH G EY L
regent:R IY JH AH N T
regime:R AH ZH IY M
regiment:R EH JH AH M AH N T
register:R EH JH AH S T ER
regret:R IH G R EH T
regular:R EH G Y AH L ER
rehearse:R IY HH ER S
reign:R EY N
reimburse:R IY IH M B ER S
rein:R EY N
reinforce:R IY IH N F AO R S
rejoice:R IH JH OY S
relapse:R IY L AE P S
relative:R EH L AH T IH V
relay:R IY L EY
relent:R IH L EH N T
relevant:R EH L AH V AH N T
reliable:R IH L AY AH B AH L
relic:R EH L IH K
relieve:R IH L IY V
religion:R IH L IH JH AH N
relinquish:R IH L IH NG K W IH SH
relish:R EH L IH SH
reluctant:R IH L AH K T AH N T
remainder:R IH M EY N D ER
remake:R IY M EY K
remand:R IH M AE N D
remarkable:R IH M AA R K AH B AH L
remiss:R IH M IH S
remit:R IH M IH T
remnant:R EH M N AH N T
remodel:R IY M AA D AH L
remorse:R IH M AO R S
remove:R IH M UW V
renaissance:R EH N AH S AA N S
rend:R EH N D
rendezvous:R AA N D EY V UW
renegade:R EH N AH G EY D
renewal:R IH N UW AH L
renounce:R IH N AW N S
renovate:R EH N AH V EY T
renown:R IH N AW N
rental:R EH N T AH L
reopen:R IY OW P AH N
repay:R IY P EY
repeal:R IH P IY L
repel:R IH P EH L
repent:R IH P EH N T
repertoire:R EH P ER T W AA R
replace:R IH P L EY S
replay:R IY P L EY
replete:R IH P L IY T
replica:R EH P L AH K AH
repose:R IH P OW Z
repress:R IH P R EH S
reprieve:R IH P R IY V
reproach:R IH P R OW CH
reproduce:R IY P R AH D UW S
reptile:R EH P T AY L
republic:R IH P AH B L IH K
repulse:R IH P AH L S
repute:R IH P Y UW T
requiem:R EH K W IY AH M
requisite:R EH K W AH Z AH T
rescind:R IH S IH N D
research:R IY S ER CH
resent:R IH Z EH N T
reservoir:R EH Z ER V W AA R
reset:R IY S EH T
resident:R EH Z IH D AH N T
residue:R EH Z AH D UW
resign:R IH Z AY N
resilient:R IH Z IH L Y AH N T
resin:R EH Z AH N
resolute:R EH Z AH L UW T
resource:R IY S AO R S
respite:R EH S P AH T
resplendent:R IH S P L EH N D AH N T
restless:R EH S T L AH S
restrain:R IH S T R EY N
restrict:R IH S T R IH K T
resume:R IH Z UW M
resurface:R IY S ER F AH S
retail:R IY T EY L
retainer:R IH T EY N ER
retaliate:R IH T AE L IY EY T
retch:R EH CH
reticent:R EH T AH S AH N T
retina:R EH T AH N AH
retinue:R EH T AH N UW
retort:R IH T AO R T
retrace:R IY T R EY S
retract:R IH T R AE K T
retribution:R EH T R AH B Y UW SH AH N
retrieve:R IH T R IY V
retro:R EH T R OW
return:R IH T ER N
reunion:R IY Y UW N Y AH N
revel:R EH V AH L
revenge:R IH V EH N JH
revenue:R EH V AH N UW
reverberate:R IH V ER B ER EY T
revere:R IH V IH R
reverend:R EH V ER AH N D
reverie:R EH V ER IY
revert:R IH V ER T
revile:R IH V AY L
revise:R IH V AY Z
revival:R IH V AY V AH L
revoke:R IH V OW K
revolt:R IH V OW L T
revolve:R IH V AA L V
revue:R IH V Y UW
reward:R IH W AO R D
rewind:R IY W AY N D
rhapsody:R AE P S AH D IY
rhetoric:R EH T ER IH K
rhino:R AY N OW
rhubarb:R UW B AA R B
rhyme:R AY M
rib:R IH B
rickety:R IH K AH T IY
ricochet:R IH K AH SH EY
rider:R AY D ER
ridicule:R IH D AH K Y UW L
riff:R IH F
rift:R IH F T
rig:R IH G
righteous:R AY CH AH S
rigor:R IH G ER
rile:R AY L
rime:R AY M
rind:R AY N D
ringlet:R IH NG L AH T
rink:R IH NG K
ripen:R AY P AH N
risque:R IH S K EY
rite:R AY T
rival:R AY V AH L
rivet:R IH V AH T
roadbed:R OW D B EH D
roadway:R OW D W EY
roamer:R OW M ER
roast:R OW S T
robber:R AA B ER
robust:R OW B AH S T
rocky:R AA K IY
rodent:R OW D AH N T
rodeo:R OW D IY OW
rogue:R OW G
roller:R OW L ER
romp:R AA M P
roost:R UW S T
rooster:R UW S T ER
rosary:R OW Z ER IY
rosebud:R OW Z B AH D
rosemary:R OW Z M EH R IY
roster:R AA S T ER
rostrum:R AA S T R AH M
rosy:R OW Z IY
rotor:R OW T ER
rotten:R AA T AH N
rotund:R OW T AH N D
rouge:R UW ZH
roughage:R AH F IH JH
roulette:R UW L EH T
roundabout:R AW N D AH B AW T
rouse:R AW Z
routine:R UW T IY N
rowdy:R AW D IY
royalty:R OY AH L T IY
rubble:R AH B AH L
ruckus:R AH K AH S
rudder:R AH D ER
ruddy:R AH D IY
rudiment:R UW D AH M AH N T
rue:R UW
ruff:R AH F
ruffian:R AH F IY AH N
ruffle:R AH F AH L
rugged:R AH G AH D
ruinous:R UW AH N AH S
rum:R AH M
rummage:R AH M IH JH
rump:R AH M P
rumple:R AH M P AH L
rumpus:R AH M P AH S
runaway:R AH N AH W EY
rundown:R AH N D AW N
runner:R AH N ER
runoff:R AH N AO F
runway:R AH N W EY
rupture:R AH P CH ER
ruse:R UW Z
russet:R AH S AH T
rustic:R AH S T IH K
rustle:R AH S AH L
rusty:R AH S T IY
rut:R AH T
ruthless:R UW TH L AH S
rye:R AY
saber:S EY B ER
sable:S EY B AH L
sabotage:S AE B AH T AA ZH
sac:S AE K
sachet:S AE SH EY
sack:S AE K
sacrament:S AE K R AH M AH N T
sacrifice:S AE K R AH F AY S
sadden:S AE D AH N
saddlebag:S AE D AH L B AE G
safari:S AH F AA R IY
safeguard:S EY F G AA R D
saffron:S AE F R AH N
sag:S AE G
sagacious:S AH G EY SH AH S
sagebrush:S EY JH B R AH SH
sake:S EY K
salary:S AE L ER IY
salient:S EY L Y AH N T
saline:S EY L IY N
saliva:S AH L AY V AH
sallow:S AE L OW
sally:S AE L IY
salmon:S AE M AH N
salon:S AH L AA N
saloon:S AH L UW N
salsa:S AA L S AH
salty:S AO L T IY
salvage:S AE L V IH JH
salvation:S AE L V EY SH AH N
salve:S AE V
salvo:S AE L V OW
samba:S AA M B AH
sameness:S EY M N AH S
sampler:S AE M P L ER
sanctify:S AE NG K T AH F AY
sanction:S AE NG K SH AH N
sanctuary:S AE NG K CH UW EH R IY
sandal:S AE N D AH L
sandstone:S AE N D S T OW N
sandwich:S AE N D W IH CH
sandy:S AE N D IY
sane:S EY N
sanitary:S AE N AH T EH R IY
sanity:S AE N AH T IY
sap:S AE P
sapling:S AE P L IH NG
sapphire:S AE F AY R
sarcasm:S AA R K AE Z AH M
sardine:S AA R D IY N
sash:S AE SH
sassy:S AE S IY
satellite:S AE T AH L AY T
satire:S AE T AY R
satisfy:S AE T AH S F AY
saturate:S AE CH ER EY T
saturday:S AE T ER D EY
saturn:S AE T ER N
satyr:S EY T ER
saucer:S AO S ER
saucy:S AO S IY
sauna:S AO N AH
saunter:S AO N T ER
sausage:S AO S AH JH
savage:S AE V IH JH
savanna:S AH V AE N AH
savior:S EY V Y ER
savor:S EY V ER
savory:S EY V ER IY
savvy:S AE V IY
sawdust:S AO D AH S T
sawmill:S AO M IH L
saxophone:S AE K S AH F OW N
scab:S K AE B
scabbard:S K AE B ER D
scaffold:S K AE F AH L D
scald:S K AO L D
scalp:S K AE L P
scalpel:S K AE L P AH L
scamp:S K AE M P
scamper:S K AE M P ER
scandal:S K AE N D AH L
scanner:S K AE N ER
scant:S K AE N T
scapegoat:S K EY P G OW T
scarcity:S K EH R S AH T IY
scarecrow:S K EH R K R OW
scenario:S AH N EH R IY OW
scenic:S IY N IH K
scepter:S EH P T ER
schedule:S K EH JH UH L
schema:S K IY M AH
scholar:S K AA L ER
schoolhouse:S K UW L HH AW S
schooner:S K UW N ER
scoff:S K AO F
scold:S K OW L D
sconce:S K AA N S
scoop:S K UW P
scoot:S K UW T
scooter:S K UW T ER
scorch:S K AO R CH
scorecard:S K AO R K AA R D
scornful:S K AO R N F AH L
scorpion:S K AO R P IY AH N
scotch:S K AA CH
scoundrel:S K AW N D R AH L
scour:S K AW ER
scourge:S K ER JH
scowl:S K AW L
scrabble:S K R AE B AH L
scram:S K R AE M
scramble:S K R AE M B AH L
scrape:S K R EY P
scratch:S K R AE CH
scrawl:S K R AO L
scrawny:S K R AO N IY
screech:S K R IY CH
screenplay:S K R IY N P L EY
scribble:S K R IH B AH L
scribe:S K R AY B
scrimmage:S K R IH M IH JH
scrimp:S K R IH M P
scripture:S K R IH P CH ER
scrounge:S K R AW N JH
scruff:S K R AH F
scruple:S K R UW P AH L
scrutiny:S K R UW T AH N IY
scuff:S K AH F
scuffle:S K AH F AH L
sculpt:S K AH L P T
sculpture:S K AH L P CH ER
scum:S K AH M
scurry:S K ER IY
scurvy:S K ER V IY
scuttle:S K AH T AH L
scythe:S AY DH
seaboard:S IY B AO R D
seacoast:S IY K OW S T
seafood:S IY F UW D
seagull:S IY G AH L
seaman:S IY M AH N
seamstress:S IY M S T R AH S
seaplane:S IY P L EY N
seaport:S IY P AO R T
sear:S IH R
searchlight:S ER CH L AY T
seashell:S IY SH EH L
seashore:S IY SH AO R
seasonal:S IY Z AH N AH L
seaweed:S IY W IY D
secede:S IH S IY D
seclude:S IH K L UW D
secondary:S EH K AH N D EH R IY
secrecy:S IY K R AH S IY
secrete:S AH K R IY T
sect:S EH K T
section:S EH K SH AH N
secular:S EH K Y AH L ER
sedan:S AH D AE N
sedate:S AH D EY T
sediment:S EH D AH M AH N T
seduce:S AH D UW S
seethe:S IY DH
seismic:S AY Z M IH K
selfless:S EH L F L AH S
semblance:S EH M B L AH N S
semester:S AH M EH S T ER
semicolon:S EH M IY K OW L AH N
seminar:S EH M AH N AA R
senate:S EH N AH T
senator:S EH N AH T ER
sender:S EH N D ER
senile:S IY N AY L
senior:S IY N Y ER
sensation:S EH N S EY SH AH N
senseless:S EH N S L AH S
sensible:S EH N S AH B AH L
sensitive:S EH N S AH T IH V
sensor:S EH N S ER
sensual:S EH N SH UW AH L
sentiment:S EH N T AH M AH N T
sentinel:S EH N T AH N AH L
sentry:S EH N T R IY
separate:S EH P ER EY T
september:S EH P T EH M B ER
sequel:S IY K W AH L
sequence:S IY K W AH N S
sequester:S IH K W EH S T ER
sequin:S IY K W AH N
serenade:S EH R AH N EY D
serenity:S ER EH N AH T IY
serf:S ER F
sergeant:S AA R JH AH N T
serial:S IH R IY AH L
serif:S EH R AH F
serum:S IH R AH M
servant:S ER V AH N T
server:S ER V ER
servile:S ER V AH L
session:S EH SH AH N
setback:S EH T B AE K
settler:S EH T L ER
setup:S EH T AH P
seven:S EH V AH N
seventeen:S EH V AH N T IY N
seventy:S EH V AH N T IY
sever:S EH V ER
sewage:S UW IH JH
sewer:S UW ER
sex:S EH K S
shabby:SH AE B IY
shack:SH AE K
shackle:SH AE K AH L
shady:SH EY D IY
shag:SH AE G
shaggy:SH AE G IY
shaker:SH EY K ER
shale:SH EY L
sham:SH AE M
shamble:SH AE M B AH L
shameful:SH EY M F AH L
shameless:SH EY M L AH S
shampoo:SH AE M P UW
shamrock:SH AE M R AA K
shank:SH AE NG K
shanty:SH AE N T IY
shapeless:SH EY P L AH S
shard:SH AA R D
shareholder:SH EH R HH OW L D ER
shark:SH AA R K
sharpen:SH AA R P AH N
shawl:SH AO L
sheaf:SH IY F
shear:SH IH R
sheath:SH IY TH
sheathe:SH IY DH
sheepish:SH IY P IH SH
sheik:SH IY K
shellac:SH AH L AE K
shellfish:SH EH L F IH SH
sheriff:SH EH R AH F
sherry:SH EH R IY
shifter:SH IH F T ER
shimmering:SH IH M ER IH NG
shin:SH IH N
shindy:SH IH N D IY
shingle:SH IH NG G AH L
shiny:SH AY N IY
shipmate:SH IH P M EY T
shipment:SH IH P M AH N T
shipwreck:SH IH P R EH K
shipyard:SH IH P Y AA R D
shirk:SH ER K
shiver:SH IH V ER
shoal:SH OW L
shocking:SH AA K IH NG
shoddy:SH AA D IY
shoelace:SH UW L EY S
shooter:SH UW T ER
shopkeeper:SH AA P K IY P ER
shoplift:SH AA P L IH F T
shoreline:SH AO R L AY N
shortage:SH AO R T AH JH
shortcake:SH AO R T K EY K
shortcut:SH AO R T K AH T
shorten:SH AO R T AH N
shorthand:SH AO R T HH AE N D
shortsighted:SH AO R T S AY T AH D
shovel:SH AH V AH L
showboat:SH OW B OW T
showcase:SH OW K EY S
showdown:SH OW D AW N
showman:SH OW M AH N
showoff:SH OW AO F
shrapnel:SH R AE P N AH L
shrew:SH R UW
shrewd:SH R UW D
shrill:SH R IH L
shrimp:SH R IH M P
shrivel:SH R IH V AH L
shroud:SH R AW D
shrubbery:SH R AH B ER IY
shuck:SH AH K
shudder:SH AH D ER
shuffle:SH AH F AH L
shun:SH AH N
shunt:SH AH N T
shutter:SH AH T ER
shuttle:SH AH T AH L
shyness:SH AY N AH S
sibling:S IH B L IH NG
sicken:S IH K AH N
sickle:S IH K AH L
sidewalk:S AY D W AO K
sideways:S AY D W EY Z
siding:S AY D IH NG
sidle:S AY D AH L
siege:S IY JH
sieve:S IH V
sift:S IH F T
sightless:S AY T L AH S
sightsee:S AY T S IY
signet:S IH G N AH T
signify:S IH G N AH F AY
silently:S AY L AH N T L IY
silhouette:S IH L AH W EH T
silicon:S IH L AH K AA N
silken:S IH L K AH N
silky:S IH L K IY
sill:S IH L
silo:S AY L OW
silt:S IH L T
silvery:S IH L V ER IY
simmer:S IH M ER
simper:S IH M P ER
simpleton:S IH M P AH L T AH N
simplify:S IH M P L AH F AY
simply:S IH M P L IY
simulate:S IH M Y AH L EY T
sincere:S IH N S IH R
sinew:S IH N Y UW
sinful:S IH N F AH L
singe:S IH N JH
single:S IH NG G AH L
singular:S IH NG G Y AH L ER
sinister:S IH N AH S T ER
sinner:S IH N ER
sinus:S AY N AH S
sipper:S IH P ER
sirloin:S ER L OY N
sirocco:S ER AA K OW
sirup:S IH R AH P
situate:S IH CH UW EY T
sixteen:S IH K S T IY N
sixty:S IH K S T IY
sizable:S AY Z AH B AH L
sizzle:S IH Z AH L
skater:S K EY T ER
skein:S K EY N
skeleton:S K EH L AH T AH N
skeptic:S K EH P T IH K
sketchy:S K EH CH IY
skew:S K Y UW
skewer:S K Y UW ER
skid:S K IH D
skiff:S K IH F
skillful:S K IH L F AH L
skim:S K IH M
skimp:S K IH M P
skimpy:S K IH M P IY
skinny:S K IH N IY
skipper:S K IH P ER
skirmish:S K ER M IH SH
skit:S K IH T
skittish:S K IH T IH SH
skylight:S K AY L AY T
skyline:S K AY L AY N
skyscraper:S K AY S K R EY P ER
slack:S L AE K
slacken:S L AE K AH N
slacks:S L AE K S
slain:S L EY N
slake:S L EY K
slander:S L AE N D ER
slang:S L AE NG
slant:S L AE N T
slash:S L AE SH
slat:S L AE T
slather:S L AE DH ER
slaughter:S L AO T ER
slavery:S L EY V ER IY
slay:S L EY
sled:S L EH D
sledge:S L EH JH
sleek:S L IY K
sleepy:S L IY P IY
slender:S L EH N D ER
sleuth:S L UW TH
slew:S L UW
slick:S L IH K
slider:S L AY D ER
slime:S L AY M
slimy:S L AY M IY
slingshot:S L IH NG SH AA T
slink:S L IH NG K
slipper:S L IH P ER
slippery:S L IH P ER IY
slit:S L IH T
slither:S L IH DH ER
sliver:S L IH V ER
slobber:S L AA B ER
slog:S L AA G
slogan:S L OW G AH N
sloop:S L UW P
slop:S L AA P
sloppy:S L AA P IY
sloth:S L AO TH
slouch:S L AW CH
slough:S L AW
slovenly:S L AH V AH N L IY
slowly:S L OW L IY
sludge:S L AH JH
slug:S L AH G
sluggish:S L AH G IH SH
sluice:S L UW S
slum:S L AH M
slump:S L AH M P
slur:S L ER
slurp:S L ER P
slush:S L AH SH
sly:S L AY
smack:S M AE K
smartly:S M AA R T L IY
smear:S M IH R
smelt:S M EH L T
smirk:S M ER K
smite:S M AY T
smith:S M IH TH
smithy:S M IH TH IY
smitten:S M IH T AH N
smock:S M AA K
smog:S M AO G
smoky:S M OW K IY
smolder:S M OW L D ER
smother:S M AH DH ER
smudge:S M AH JH
smug:S M AH G
smuggle:S M AH G AH L
smut:S M AH T
snack:S N AE K
snag:S N AE G
snail:S N EY L
snapper:S N AE P ER
snappy:S N AE P IY
snapshot:S N AE P SH AA T
snarl:S N AA R L
snatch:S N AE CH
sneaker:S N IY K ER
sneer:S N IH R
sneeze:S N IY Z
snicker:S N IH K ER
snide:S N AY D
snip:S N IH P
snipe:S N AY P
sniper:S N AY P ER
snippet:S N IH P AH T
snitch:S N IH CH
snob:S N AA B
snooze:S N UW Z
snore:S N AO R
snorkel:S N AO R K AH L
snort:S N AO R T
snout:S N AW T
snowball:S N OW B AO L
snowfall:S N OW F AO L
snowflake:S N OW F L EY K
snowman:S N OW M AE N
snowy:S N OW IY
snub:S N AH B
snuff:S N AH F
snug:S N AH G
snuggle:S N AH G AH L
soapy:S OW P IY
sober:S OW B ER
soccer:S AA K ER
sociable:S OW SH AH B AH L
society:S AH S AY AH T IY
socket:S AA K AH T
sod:S AA D
sodden:S AA D AH N
sodium:S OW D IY AH M
soften:S AO F AH N
softness:S AO F T N AH S
software:S AO F T W EH R
soggy:S AA G IY
soiree:S W AA R EY
solace:S AA L AH S
solder:S AA D ER
solely:S OW L L IY
solemn:S AA L AH M
solicit:S AH L IH S AH T
solidify:S AH L IH D AH F AY
solitaire:S AA L AH T EH R
solitary:S AA L AH T EH R IY
solitude:S AA L AH T UW D
solstice:S AA L S T AH S
soluble:S AA L Y AH B AH L
solution:S AH L UW SH AH N
solvent:S AA L V AH N T
somber:S AA M B ER
sombrero:S AA M B R EH R OW
somebody:S AH M B AA D IY
someday:S AH M D EY
somewhat:S AH M W AH T
sonar:S OW N AA R
sonata:S AH N AA T AH
songbird:S AO NG B ER D
sonic:S AA N IH K
sonnet:S AA N AH T
soot:S UH T
soothe:S UW DH
sophomore:S AA F AH M AO R
sorcerer:S AO R S ER ER
sorcery:S AO R S ER IY
sordid:S AO R D AH D
sorrel:S AO R AH L
sortie:S AO R T IY
soulful:S OW L F AH L
soundless:S AW N D L AH S
soup:S UW P
sourness:S AW ER N AH S
souse:S AW S
southern:S AH DH ER N
souvenir:S UW V AH N IH R
sovereign:S AA V ER AH N
sow:S OW
soybean:S OY B IY N
spa:S P AA
spacious:S P EY SH AH S
spackle:S P AE K AH L
spaghetti:S P AH G EH T IY
spangle:S P AE NG G AH L
spaniel:S P AE N Y AH L
spank:S P AE NG K
spar:S P AA R
sparingly:S P EH R IH NG L IY
sparkle:S P AA R K AH L
sparrow:S P EH R OW
sparse:S P AA R S
spartan:S P AA R T AH N
spasm:S P AE Z AH M
spat:S P AE T
spatter:S P AE T ER
spatula:S P AE CH AH L AH
spawn:S P AO N
speaker:S P IY K ER
spearmint:S P IH R M IH N T
species:S P IY SH IY Z
specify:S P EH S AH F AY
specimen:S P EH S AH M AH N
speck:S P EH K
speckle:S P EH K AH L
spectacle:S P EH K T AH K AH L
specter:S P EH K T ER
spectral:S P EH K T R AH L
spectrum:S P EH K T R AH M
speculate:S P EH K Y AH L EY T
speechless:S P IY CH L AH S
speedometer:S P IY D AA M AH T ER
speedy:S P IY D IY
spellbound:S P EH L B AW N D
speller:S P EH L ER
spender:S P EH N D ER
sperm:S P ER M
spew:S P Y UW
spherical:S F IH R IH K AH L
sphinx:S F IH NG K S
spicy:S P AY S IY
spigot:S P IH G AH T
spike:S P AY K
spiky:S P AY K IY
spillway:S P IH L W EY
spinach:S P IH N AH CH
spindle:S P IH N D AH L
spinster:S P IH N S T ER
spiny:S P AY N IY
spire:S P AY R
spiritual:S P IH R IH CH UW AH L
spit:S P IH T
spiteful:S P AY T F AH L
spleen:S P L IY N
splendor:S P L EH N D ER
splice:S P L AY S
splint:S P L IH N T
splinter:S P L IH N T ER
splotch:S P L AA CH
splurge:S P L ER JH
spoiler:S P OY L ER
spokesman:S P OW K S M AH N
spontaneous:S P AA N T EY N IY AH S
spoof:S P UW F
spook:S P UW K
spooky:S P UW K IY
spool:S P UW L
spore:S P AO R
sporty:S P AO R T IY
spotless:S P AA T L AH S
spotlight:S P AA T L AY T
spouse:S P AW S
spout:S P AW T
sprain:S P R EY N
sprang:S P R AE NG
sprawl:S P R AO L
spray:S P R EY
spreader:S P R EH D ER
spree:S P R IY
sprig:S P R IH G
sprightly:S P R AY T L IY
springtime:S P R IH NG T AY M
sprinkle:S P R IH NG K AH L
sprinter:S P R IH N T ER
sprite:S P R AY T
sprocket:S P R AA K AH T
spruce:S P R UW S
sprung:S P R AH NG
spry:S P R AY
spud:S P AH D
spunk:S P AH NG K
spurn:S P ER N
spurt:S P ER T
sputter:S P AH T ER
squabble:S K W AA B AH L
squadron:S K W AA D R AH N
squalid:S K W AA L AH D
squall:S K W AO L
squalor:S K W AA L ER
squander:S K W AA N D ER
squash:S K W AA SH
squat:S K W AA T
squaw:S K W AO
squawk:S K W AO K
squeak:S K W IY K
squeal:S K W IY L
squeamish:S K W IY M IH SH
squelch:S K W EH L CH
squid:S K W IH D
squint:S K W IH N T
squire:S K W AY R
squirm:S K W ER M
squirrel:S K W ER AH L
squirt:S K W ER T
stab:S T AE B
stabilize:S T EY B AH L AY Z
stable:S T EY B AH L
stadium:S T EY D IY AH M
stagger:S T AE G ER
stagnant:S T AE G N AH N T
staid:S T EY D
stainless:S T EY N L AH S
staircase:S T EH R K EY S
stairway:S T EH R W EY
stalemate:S T EY L M EY T
stalk:S T AO K
stallion:S T AE L Y AH N
stalwart:S T AO L W ER T
stamen:S T EY M AH N
stamina:S T AE M AH N AH
stammer:S T AE M ER
stampede:S T AE M P IY D
stance:S T AE N S
stanch:S T AO N CH
standby:S T AE N D B AY
standoff:S T AE N D AO F
standpoint:S T AE N D P OY N T
stanza:S T AE N Z AH
staple:S T EY P AH L
starboard:S T AA R B ER D
starch:S T AA R CH
stardom:S T AA R D AH M
stardust:S T AA R D AH S T
stark:S T AA R K
starling:S T AA R L IH NG
starry:S T AA R IY
startle:S T AA R T AH L
starve:S T AA R V
stash:S T AE SH
stately:S T EY T L IY
statement:S T EY T M AH N T
statesman:S T EY T S M AH N
static:S T AE T IH K
stationary:S T EY SH AH N EH R IY
stationery:S T EY SH AH N EH R IY
statistic:S T AH T IH S T IH K
stature:S T AE CH ER
status:S T AE T AH S
statute:S T AE CH UW T
staunch:S T AO N CH
stave:S T EY V
steadfast:S T EH D F AE S T
steak:S T EY K
stealth:S T EH L TH
steamboat:S T IY M B OW T
steed:S T IY D
steeply:S T IY P L IY
steeple:S T IY P AH L
stellar:S T EH L ER
stencil:S T EH N S AH L
stench:S T EH N CH
sterile:S T EH R AH L
sterling:S T ER L IH NG
sternum:S T ER N AH M
stew:S T UW
steward:S T UW ER D
sticker:S T IH K ER
stifle:S T AY F AH L
stigma:S T IH G M AH
stile:S T AY L
stillness:S T IH L N AH S
stilt:S T IH L T
stimulate:S T IH M Y AH L EY T
stingy:S T IH N JH IY
stink:S T IH NG K
stint:S T IH N T
stipend:S T AY P EH N D
stipple:S T IH P AH L
stipulate:S T IH P Y AH L EY T
stirrup:S T ER AH P
stockade:S T AA K EY D
stocking:S T AA K IH NG
stockpile:S T AA K P AY L
stocky:S T AA K IY
stoic:S T OW IH K
stoke:S T OW K
stolid:S T AA L AH D
stomach:S T AH M AH K
stomp:S T AA M P
stony:S T OW N IY
stooge:S T UW JH
stoop:S T UW P
stoppage:S T AA P IH JH
stopper:S T AA P ER
stopwatch:S T AA P W AA CH
storage:S T AO R IH JH
stork:S T AO R K
stormy:S T AO R M IY
storybook:S T AO R IY B UH K
stout:S T AW T
stow:S T OW
straddle:S T R AE D AH L
straggle:S T R AE G AH L
straight:S T R EY T
straighten:S T R EY T AH N
strainer:S T R EY N ER
strait:S T R EY T
strangle:S T R AE NG G AH L
strapping:S T R AE P IH NG
strata:S T R AE T AH
strategy:S T R AE T AH JH IY
stratum:S T R AE T AH M
strawberry:S T R AO B EH R IY
streak:S T R IY K
streamer:S T R IY M ER
streamline:S T R IY M L AY N
streetcar:S T R IY T K AA R
strengthen:S T R EH NG TH AH N
strenuous:S T R EH N Y UW AH S
strew:S T R UW
stricken:S T R IH K AH N
strictly:S T R IH K T L IY
strife:S T R AY F
striker:S T R AY K ER
stringent:S T R IH N JH AH N T
stripe:S T R AY P
strive:S T R AY V
strobe:S T R OW B
stroll:S T R OW L
stronghold:S T R AO NG HH OW L D
strop:S T R AA P
structure:S T R AH K CH ER
struggle:S T R AH G AH L
strum:S T R AH M
strut:S T R AH T
stub:S T AH B
stubble:S T AH B AH L
stubborn:S T AH B ER N
stucco:S T AH K OW
stud:S T AH D
student:S T UW D AH N T
studio:S T UW D IY OW
studious:S T UW D IY AH S
stuffing:S T AH F IH NG
stuffy:S T AH F IY
stunt:S T AH N T
stupendous:S T UW P EH N D AH S
stupid:S T UW P AH D
stupor:S T UW P ER
sturdy:S T ER D IY
stutter:S T AH T ER
sty:S T AY
stylish:S T AY L IH SH
stylus:S T AY L AH S
subdue:S AH B D UW
submerge:S AH B M ER JH
subsequent:S AH B S AH K W AH N T
subside:S AH B S AY D
subsidy:S AH B S AH D IY
subsist:S AH B S IH S T
substance:S AH B S T AH N S
subterfuge:S AH B T ER F Y UW JH
suburb:S AH B ER B
subvert:S AH B V ER T
subway:S AH B W EY
succeed:S AH K S IY D
success:S AH K S EH S
succumb:S AH K AH M
suck:S AH K
suction:S AH K SH AH N
sudden:S AH D AH N
suds:S AH D Z
sue:S UW
suede:S W EY D
suet:S UW AH T
suffice:S AH F AY S
suffix:S AH F IH K S
suffocate:S AH F AH K EY T
suffrage:S AH F R IH JH
suicide:S UW AH S AY D
suitable:S UW T AH B AH L
suitcase:S UW T K EY S
suitor:S UW T ER
sulk:S AH L K
sulky:S AH L K IY
sullen:S AH L AH N
sully:S AH L IY
sulfur:S AH L F ER
sultan:S AH L T AH N
sultry:S AH L T R IY
sum:S AH M
sumac:S UW M AE K
summary:S AH M ER IY
summery:S AH M ER IY
sunbeam:S AH N B IY M
sunburn:S AH N B ER N
sundae:S AH N D EY
sundial:S AH N D AY AH L
sundry:S AH N D R IY
sunflower:S AH N F L AW ER
sunless:S AH N L AH S
sunny:S AH N IY
sunshine:S AH N SH AY N
superb:S UW P ER B
superficial:S UW P ER F IH SH AH L
superior:S AH P IH R IY ER
supernova:S UW P ER N OW V AH
supervise:S UW P ER V AY Z
supple:S AH P AH L
supplement:S AH P L AH M AH N T
suppliant:S AH P L IY AH N T
supportive:S AH P AO R T IH V
suppose:S AH P OW Z
suppress:S AH P R EH S
supreme:S AH P R IY M
surcharge:S ER CH AA R JH
surely:SH UH R L IY
surfeit:S ER F AH T
surgeon:S ER JH AH N
surgery:S ER JH ER IY
surly:S ER L IY
surmise:S ER M AY Z
surmount:S ER M AW N T
surname:S ER N EY M
surpass:S ER P AE S
surplus:S ER P L AH S
surrender:S ER EH N D ER
surrogate:S ER AH G AH T
surveyor:S ER V EY ER
survival:S ER V AY V AH L
survivor:S ER V AY V ER
susceptible:S AH S EH P T AH B AH L
suspense:S AH S P EH N S
suspicion:S AH S P IH SH AH N
sustenance:S AH S T AH N AH N S
svelte:S V EH L T
swab:S W AA B
swaddle:S W AA D AH L
swagger:S W AE G ER
swallow:S W AA L OW
swam:S W AE M
swampy:S W AA M P IY
swank:S W AE NG K
sward:S W AO R D
swarm:S W AO R M
swarthy:S W AO R DH IY
swash:S W AA SH
swat:S W AA T
swatch:S W AA CH
swath:S W AA TH
swathe:S W EY DH
sweatshirt:S W EH T SH ER T
sweaty:S W EH T IY
sweeper:S W IY P ER
sweeten:S W IY T AH N
sweetheart:S W IY T HH AA R T
sweetness:S W IY T N AH S
swelter:S W EH L T ER
swerve:S W ER V
swiftly:S W IH F T L IY
swig:S W IH G
swill:S W IH L
swimmer:S W IH M ER
swindle:S W IH N D AH L
swine:S W AY N
swinger:S W IH NG ER
swipe:S W AY P
swish:S W IH SH
switchboard:S W IH CH B AO R D
swivel:S W IH V AH L
swollen:S W OW L AH N
swoon:S W UW N
swoop:S W UW P
sycamore:S IH K AH M AO R
syllable:S IH L AH B AH L
syllabus:S IH L AH B AH S
symbolic:S IH M B AA L IH K
symmetry:S IH M AH T R IY
sympathy:S IH M P AH TH IY
symptom:S IH M P T AH M
synagogue:S IH N AH G AO G
sync:S IH NG K
syndicate:S IH N D AH K AH T
syndrome:S IH N D R OW M
synergy:S IH N ER JH IY
synonym:S IH N AH N IH M
syntax:S IH N T AE K S
synthesize:S IH N TH AH S AY Z
synthetic:S IH N TH EH T IH K
syrup:S ER AH P
systematic:S IH S T AH M AE T IH K
tab:T AE B
tabby:T AE B IY
tablecloth:T EY B AH L K L AO TH
tablespoon:T EY B AH L S P UW N
tablet:T AE B L AH T
tabloid:T AE B L OY D
taboo:T AE B UW
tabulate:T AE B Y AH L EY T
tacit:T AE S AH T
tact:T AE K T
tactic:T AE K T IH K
tactile:T AE K T AH L
tadpole:T AE D P OW L
taffeta:T AE F AH T AH
taffy:T AE F IY
tailgate:T EY L G EY T
tailor:T EY L ER
taint:T EY N T
takeoff:T EY K AO F
takeover:T EY K OW V ER
talc:T AE L K
talented:T AE L AH N T AH D
talisman:T AE L AH Z M AH N
talkative:T AO K AH T IH V
tallow:T AE L OW
tally:T AE L IY
talon:T AE L AH N
tamale:T AH M AA L IY
tambourine:T AE M B ER IY N
tamper:T AE M P ER
tanager:T AE N AH JH ER
tandem:T AE N D AH M
tang:T AE NG
tangent:T AE N JH AH N T
tangerine:T AE N JH ER IY N
tangible:T AE N JH AH B AH L
tango:T AE NG G OW
tangy:T AE NG IY
tankard:T AE NG K ER D
tanker:T AE NG K ER
tanner:T AE N ER
tantalum:T AE N T AH L AH M
tantamount:T AE N T AH M AW N T
tantrum:T AE N T R AH M
taper:T EY P ER
tapestry:T AE P AH S T R IY
tapioca:T AE P IY OW K AH
tar:T AA R
tardy:T AA R D IY
tariff:T EH R AH F
tarnish:T AA R N IH SH
tarot:T EH R OW
tarpaulin:T AA R P AO L AH N
tarragon:T EH R AH G AA N
tart:T AA R T
tartan:T AA R T AH N
tartar:T AA R T ER
taskmaster:T AE S K M AE S T ER
tassel:T AE S AH L
tasteful:T EY S T F AH L
tasteless:T EY S T L AH S
tasty:T EY S T IY
tatter:T AE T ER
tattle:T AE T AH L
tattoo:T AE T UW
taunt:T AO N T
taut:T AO T
tavern:T AE V ER N
tawdry:T AO D R IY
tawny:T AO N IY
taxation:T AE K S EY SH AH N
taxi:T AE K S IY
teacup:T IY K AH P
teak:T IY K
teapot:T IY P AA T
tearful:T IH R F AH L
teaspoon:T IY S P UW N
teat:T IY T
technical:T EH K N IH K AH L
technique:T EH K N IY K
tedious:T IY D IY AH S
teem:T IY M
teenager:T IY N EY JH ER
teeter:T IY T ER
teethe:T IY DH
telecast:T EH L AH K AE S T
telegram:T EH L AH G R AE M
telegraph:T EH L AH G R AE F
telemetry:T AH L EH M AH T R IY
telephone:T EH L AH F OW N
telescope:T EH L AH S K OW P
televise:T EH L AH V AY Z
teller:T EH L ER
temerity:T AH M EH R AH T IY
temperament:T EH M P R AH M AH N T
tempest:T EH M P AH S T
template:T EH M P L AH T
temporal:T EH M P ER AH L
temporary:T EH M P ER EH R IY
temptation:T EH M P T EY SH AH N
tenacious:T AH N EY SH AH S
tenant:T EH N AH N T
tendency:T EH N D AH N S IY
tendon:T EH N D AH N
tendril:T EH N D R AH L
tenement:T EH N AH M AH N T
tenet:T EH N AH T
tennis:T EH N AH S
tensile:T EH N S AH L
tension:T EH N SH AH N
tentacle:T EH N T AH K AH L
tentative:T EH N T AH T IH V
tenth:T EH N TH
tenuous:T EH N Y UW AH S
tenure:T EH N Y ER
tepee:T IY P IY
tepid:T EH P AH D
terminal:T ER M AH N AH L
terminate:T ER M AH N EY T
termite:T ER M AY T
terrace:T EH R AH S
terrain:T ER EY N
terrestrial:T ER EH S T R IY AH L
terrible:T EH R AH B AH L
terrier:T EH R IY ER
terrific:T ER IH F IH K
terrify:T EH R AH F AY
territory:T EH R AH T AO R IY
terrorize:T EH R ER AY Z
terse:T ER S
testament:T EH S T AH M AH N T
testify:T EH S T AH F AY
testimony:T EH S T AH M OW N IY
tether:T EH DH ER
textbook:T EH K S T B UH K
textile:T EH K S T AY L
texture:T EH K S CH ER
thankful:TH AE NG K F AH L
thankless:TH AE NG K L AH S
thatch:TH AE CH
thaw:TH AO
thematic:TH IY M AE T IH K
theology:TH IY AA L AH JH IY
theorem:TH IH R AH M
therapy:TH EH R AH P IY
thereafter:DH EH R AE F T ER
thereby:DH EH R B AY
therefore:DH EH R F AO R
thermal:TH ER M AH L
thermos:TH ER M AH S
thesis:TH IY S AH S
theta:TH EY T AH
thicken:TH IH K AH N
thicket:TH IH K AH T
thickness:TH IH K N AH S
thigh:TH AY
thimble:TH IH M B AH L
thinker:TH IH NG K ER
thirdly:TH ER D L IY
thirsty:TH ER S T IY
thistle:TH IH S AH L
thither:DH IH DH ER
thong:TH AO NG
thorax:TH AO R AE K S
thorny:TH AO R N IY
thorough:TH ER OW
though:DH OW
thoughtful:TH AO T F AH L
thoughtless:TH AO T L AH S
thrash:TH R AE SH
threadbare:TH R EH D B EH R
threaten:TH R EH T AH N
threshold:TH R EH SH HH OW L D
thrift:TH R IH F T
thrifty:TH R IH F T IY
throb:TH R AA B
throng:TH R AO NG
throttle:TH R AA T AH L
throughout:TH R UW AW T
throwback:TH R OW B AE K
thrush:TH R AH SH
thud:TH AH D
thug:TH AH G
thump:TH AH M P
thunderbolt:TH AH N D ER B OW L T
thursday:TH ER Z D EY
thwart:TH W AO R T
thyme:T AY M
tiara:T IY AA R AH
tibia:T IH B IY AH
ticker:T IH K ER
tickle:T IH K AH L
tidal:T AY D AH L
tidbit:T IH D B IH T
tiding:T AY D IH NG
tier:T IH R
tighten:T AY T AH N
tightrope:T AY T R OW P
tights:T AY T S
tilde:T IH L D AH
tiller:T IH L ER
tinsel:T IH N S AH L
tint:T IH N T
tiptoe:T IH P T OW
tirade:T AY R EY D
tireless:T AY R L AH S
tiresome:T AY R S AH M
tissue:T IH SH UW
tithe:T AY DH
titillate:T IH T AH L EY T
titanic:T AY T AE N IH K
toad:T OW D
toadstool:T OW D S T UW L
toaster:T OW S T ER
tobacco:T AH B AE K OW
toddle:T AA D AH L
toddler:T AA D L ER
toffee:T AO F IY
toga:T OW G AH
toggle:T AA G AH L
toilet:T OY L AH T
tolerant:T AA L ER AH N T
tolerate:T AA L ER EY T
tomato:T AH M EY T OW
tomboy:T AA M B OY
tombstone:T UW M S T OW N
tomcat:T AA M K AE T
tome:T OW M
tonic:T AA N IH K
tonsil:T AA N S AH L
toolbox:T UW L B AA K S
toothpaste:T UW TH P EY S T
topaz:T OW P AE Z
topical:T AA P IH K AH L
topple:T AA P AH L
toreador:T AO R IY AH D AO R
torment:T AO R M EH N T
tornado:T AO R N EY D OW
torpedo:T AO R P IY D OW
torpid:T AO R P AH D
torrent:T AO R AH N T
torrid:T AO R AH D
torso:T AO R S OW
tortilla:T AO R T IY AH
tortoise:T AO R T AH S
torture:T AO R CH ER
total:T OW T AH L
totem:T OW T AH M
totter:T AA T ER
toucan:T UW K AE N
touchdown:T AH CH D AW N
touching:T AH CH IH NG
touchy:T AH CH IY
toughen:T AH F AH N
toupee:T UW P EY
tourist:T UH R AH S T
tournament:T UH R N AH M AH N T
tousle:T AW Z AH L
tout:T AW T
tow:T OW
towel:T AW AH L
towering:T AW ER IH NG
township:T AW N SH IH P
toxic:T AA K S IH K
toxin:T AA K S AH N
tracery:T R EY S ER IY
trachea:T R EY K IY AH
tractor:T R AE K T ER
trademark:T R EY D M AA R K
trader:T R EY D ER
tradition:T R AH D IH SH AH N
traffic:T R AE F IH K
tragedy:T R AE JH AH D IY
tragic:T R AE JH IH K
trailer:T R EY L ER
trainee:T R EY N IY
trainer:T R EY N ER
traipse:T R EY P S
traitor:T R EY T ER
trajectory:T R AH JH EH K T ER IY
tram:T R AE M
trammel:T R AE M AH L
tramp:T R AE M P
trample:T R AE M P AH L
trampoline:T R AE M P AH L IY N
tranquil:T R AE NG K W AH L
transact:T R AE N Z AE K T
transcend:T R AE N S EH N D
transcribe:T R AE N S K R AY B
transfix:T R AE N S F IH K S
transform:T R AE N S F AO R M
transgress:T R AE N S G R EH S
transient:T R AE N ZH AH N T
transistor:T R AE N Z IH S T ER
transition:T R AE N Z IH SH AH N
translate:T R AE N Z L EY T
transmit:T R AE N Z M IH T
transom:T R AE N S AH M
transparent:T R AE N S P EH R AH N T
transpire:T R AE N S P AY R
transplant:T R AE N S P L AE N T
transport:T R AE N S P AO R T
transpose:T R AE N S P OW Z
trapdoor:T R AE P D AO R
trapeze:T R AE P IY Z
trapper:T R AE P ER
trauma:T R AO M AH
traverse:T R AH V ER S
travesty:T R AE V AH S T IY
trawl:T R AO L
treacherous:T R EH CH ER AH S
treadmill:T R EH D M IH L
treason:T R IY Z AH N
treasurer:T R EH ZH ER ER
treatise:T R IY T AH S
treatment:T R IY T M AH N T
treaty:T R IY T IY
treble:T R EH B AH L
trellis:T R EH L AH S
tremendous:T R AH M EH N D AH S
tremor:T R EH M ER
trench:T R EH N CH
trendy:T R EH N D IY
trepidation:T R EH P AH D EY SH AH N
trespass:T R EH S P AE S
trestle:T R EH S AH L
triad:T R AY AE D
triangle:T R AY AE NG G AH L
tribal:T R AY B AH L
tribunal:T R AY B Y UW N AH L
tribute:T R IH B Y UW T
trickery:T R IH K ER IY
trickle:T R IH K AH L
tricky:T R IH K IY
tricycle:T R AY S IH K AH L
trident:T R AY D AH N T
trifle:T R AY F AH L
trigger:T R IH G ER
trilogy:T R IH L AH JH IY
trimester:T R AY M EH S T ER
trinket:T R IH NG K AH T
triplet:T R IH P L AH T
tripod:T R AY P AA D
trite:T R AY T
triumphant:T R AY AH M F AH N T
trivial:T R IH V IY AH L
trolley:T R AA L IY
trombone:T R AA M B OW N
tromp:T R AA M P
trooper:T R UW P ER
trot:T R AA T
troubadour:T R UW B AH D AO R
troublesome:T R AH B AH L S AH M
trousers:T R AW Z ER Z
trousseau:T R UW S OW
trowel:T R AW AH L
truant:T R UW AH N T
truce:T R UW S
trucker:T R AH K ER
trudge:T R AH JH
truffle:T R AH F AH L
truism:T R UW IH Z AH M
trump:T R AH M P
trundle:T R AH N D AH L
truss:T R AH S
trustee:T R AH S T IY
trustworthy:T R AH S T W ER DH IY
truthful:T R UW TH F AH L
tryst:T R IH S T
tub:T AH B
tuba:T UW B AH
tuber:T UW B ER
tubular:T UW B Y AH L ER
tuition:T UW IH SH AH N
tumbleweed:T AH M B AH L W IY D
tumbler:T AH M B L ER
tummy:T AH M IY
tumor:T UW M ER
tumult:T UW M AH L T
tundra:T AH N D R AH
tuner:T UW N ER
tungsten:T AH NG S T AH N
tunic:T UW N IH K
turban:T ER B AH N
turbine:T ER B AY N
turbulent:T ER B Y AH L AH N T
tureen:T UH R IY N
turf:T ER F
turkey:T ER K IY
turmoil:T ER M OY L
turnip:T ER N AH P
turnout:T ER N AW T
turnover:T ER N OW V ER
turnpike:T ER N P AY K
turpentine:T ER P AH N T AY N
turpitude:T ER P AH T UW D
turquoise:T ER K OY Z
turret:T ER AH T
tusk:T AH S K
tussle:T AH S AH L
tuxedo:T AH K S IY D OW
twang:T W AE NG
tweak:T W IY K
tweed:T W IY D
tweet:T W IY T
tweezers:T W IY Z ER Z
twelfth:T W EH L F TH
twiddle:T W IH D AH L
twirl:T W ER L
twitch:T W IH CH
twitter:T W IH T ER
tycoon:T AY K UW N
tyke:T AY K
typewriter:T AY P R AY T ER
typhoid:T AY F OY D
typhoon:T AY F UW N
typical:T IH P IH K AH L
typify:T IH P AH F AY
tyrant:T AY R AH N T
udder:AH D ER
ugly:AH G L IY
ukulele:Y UW K AH L EY L IY
ulcer:AH L S ER
ultimate:AH L T AH M AH T
ultrasound:AH L T R AH S AW N D
umpire:AH M P AY R
unanimous:Y UW N AE N AH M AH S
unarmed:AH N AA R M D
unaware:AH N AH W EH R
unbeaten:AH N B IY T AH N
unbroken:AH N B R OW K AH N
uncanny:AH N K AE N IY
uncertain:AH N S ER T AH N
uncommon:AH N K AA M AH N
unconscious:AH N K AA N SH AH S
uncover:AH N K AH V ER
undecided:AH N D IH S AY D AH D
underdog:AH N D ER D AO G
undergo:AH N D ER G OW
underground:AH N D ER G R AW N D
underneath:AH N D ER N IY TH
understand:AH N D ER S T AE N D
undertake:AH N D ER T EY K
underwater:AH N D ER W AO T ER
underway:AH N D ER W EY
undulate:AH N JH AH L EY T
uneasy:AH N IY Z IY
unequal:AH N IY K W AH L
uneven:AH N IY V AH N
unfair:AH N F EH R
unfaithful:AH N F EY TH F AH L
unfinished:AH N F IH N IH SH T
unfit:AH N F IH T
unfortunate:AH N F AO R CH AH N AH T
unfriendly:AH N F R EH N D L IY
ungainly:AH N G EY N L IY
unhappy:AH N HH AE P IY
unheard:AH N HH ER D
unicorn:Y UW N IH K AO R N
uniform:Y UW N AH F AO R M
unison:Y UW N AH S AH N
unitary:Y UW N AH T EH R IY
universal:Y UW N AH V ER S AH L
unjust:AH N JH AH S T
unkempt:AH N K EH M P T
unkind:AH N K AY N D
unlikely:AH N L AY K L IY
unlucky:AH N L AH K IY
unmistakable:AH N M IH S T EY K AH B AH L
unnatural:AH N N AE CH ER AH L
unravel:AH N R AE V AH L
unreal:AH N R IY L
unrest:AH N R EH S T
unruly:AH N R UW L IY
unsafe:AH N S EY F
unsound:AH N S AW N D
unsteady:AH N S T EH D IY
untidy:AH N T AY D IY
untie:AH N T AY
untimely:AH N T AY M L IY
untold:AH N T OW L D
untrue:AH N T R UW
unusual:AH N Y UW ZH UW AH L
unveil:AH N V EY L
unwell:AH N W EH L
unwilling:AH N W IH L IH NG
unwind:AH N W AY N D
unwise:AH N W AY Z
unworthy:AH N W ER DH IY
upbeat:AH P B IY T
upbringing:AH P B R IH NG IH NG
upgrade:AH P G R EY D
upheaval:AH P HH IY V AH L
uphill:AH P HH IH L
upholster:AH P HH OW L S T ER
upkeep:AH P K IY P
upland:AH P L AH N D
upon:AH P AA N
uppermost:AH P ER M OW S T
uprising:AH P R AY Z IH NG
upshot:AH P SH AA T
upside:AH P S AY D
upstairs:AH P S T EH R Z
upstart:AH P S T AA R T
upstream:AH P S T R IY M
uptake:AH P T EY K
uptown:AH P T AW N
upturn:AH P T ER N
uranium:Y UH R EY N IY AH M
urchin:ER CH AH N
urgency:ER JH AH N S IY
urine:Y UH R AH N
urn:ER N
usable:Y UW Z AH B AH L
usage:Y UW S IH JH
useless:Y UW S L AH S
usher:AH SH ER
utensil:Y UW T EH N S AH L
utility:Y UW T IH L AH T IY
utilize:Y UW T AH L AY Z
utmost:AH T M OW S T
utopia:Y UW T OW P IY AH
utterance:AH T ER AH N S
vacate:V EY K EY T
vacation:V EY K EY SH AH N
vaccine:V AE K S IY N
vagrant:V EY G R AH N T
valentine:V AE L AH N T AY N
valet:V AE L EY
valiant:V AE L Y AH N T
validate:V AE L AH D EY T
valise:V AH L IY S
vampire:V AE M P AY R
vandal:V AE N D AH L
vane:V EY N
vanguard:V AE N G AA R D
vanilla:V AH N IH L AH
vanity:V AE N AH T IY
vantage:V AE N T IH JH
varnish:V AA R N IH SH
varsity:V AA R S AH T IY
various:V EH R IY AH S
vassal:V AE S AH L
vat:V AE T
vaudeville:V AO D V IH L
vault:V AO L T
vaunt:V AO N T
veal:V IY L
veer:V IH R
vegetable:V EH JH T AH B AH L
vehement:V IY AH M AH N T
vehicle:V IY HH IH K AH L
velocity:V AH L AA S AH T IY
velvet:V EH L V AH T
veneer:V AH N IH R
venerate:V EH N ER EY T
vengeance:V EH N JH AH N S
venison:V EH N AH S AH N
ventricle:V EH N T R AH K AH L
veranda:V ER AE N D AH
verbal:V ER B AH L
verbatim:V ER B EY T AH M
verdict:V ER D IH K T
verdant:V ER D AH N T
verify:V EH R AH F AY
vermin:V ER M AH N
vernacular:V ER N AE K Y AH L ER
versatile:V ER S AH T AH L
version:V ER ZH AH N
vertebra:V ER T AH B R AH
vertical:V ER T IH K AH L
vertigo:V ER T IH G OW
verve:V ER V
vestige:V EH S T IH JH
vestry:V EH S T R IY
vex:V EH K S
viaduct:V AY AH D AH K T
vial:V AY AH L
vibrant:V AY B R AH N T
vibration:V AY B R EY SH AH N
vibrato:V IH B R AA T OW
vicar:V IH K ER
vicinity:V AH S IH N AH T IY
vicious:V IH SH AH S
victory:V IH K T ER IY
victual:V IH T AH L
vigil:V IH JH AH L
vigilant:V IH JH AH L AH N T
vignette:V IH N Y EH T
viking:V AY K IH NG
villain:V IH L AH N
vindicate:V IH N D AH K EY T
vinegar:V IH N AH G ER
vineyard:V IH N Y ER D
vintage:V IH N T IH JH
viola:V IY OW L AH
violate:V AY AH L EY T
violent:V AY AH L AH N T
virtuoso:V ER CH UW OW S OW
virtuous:V ER CH UW AH S
virulent:V IH R Y AH L AH N T
visage:V IH Z IH JH
visceral:V IH S ER AH L
viscount:V AY K AW N T
vise:V AY S
visible:V IH Z AH B AH L
visionary:V IH ZH AH N EH R IY
visitor:V IH Z IH T ER
visor:V AY Z ER
vista:V IH S T AH
visualize:V IH ZH AH W AH L AY Z
vitally:V AY T AH L IY
vitamin:V AY T AH M AH N
vivacious:V AH V EY SH AH S
vixen:V IH K S AH N
vocalist:V OW K AH L AH S T
vocation:V OW K EY SH AH N
vodka:V AA D K AH
vogue:V OW G
volatile:V AA L AH T AH L
volcano:V AA L K EY N OW
volley:V AA L IY
voluble:V AA L Y AH B AH L
voluntary:V AA L AH N T EH R IY
volunteer:V AA L AH N T IH R
vomit:V AA M AH T
voodoo:V UW D UW
voracious:V AO R EY SH AH S
voter:V OW T ER
vouch:V AW CH
voucher:V AW CH ER
voyager:V OY AH JH ER
vulgar:V AH L G ER
vulnerable:V AH L N ER AH B AH L
vulture:V AH L CH ER
waddle:W AA D AH L
wafer:W EY F ER
waffle:W AA F AH L
waft:W AA F T
wag:W AE G
wager:W EY JH ER
waggle:W AE G AH L
waif:W EY F
wail:W EY L
wainscot:W EY N S K AH T
waiter:W EY T ER
waitress:W EY T R AH S
waive:W EY V
wakeful:W EY K F AH L
walker:W AO K ER
walkway:W AO K W EY
wallop:W AA L AH P
wallow:W AA L OW
walrus:W AO L R AH S
waltz:W AO L T S
wan:W AA N
wand:W AA N D
wanderer:W AA N D ER ER
wane:W EY N
wanton:W AA N T AH N
warble:W AO R B AH L
warden:W AO R D AH N
wardrobe:W AO R D R OW B
ware:W EH R
warehouse:W EH R HH AW S
warfare:W AO R F EH R
warhead:W AO R HH EH D
warlock:W AO R L AA K
warmly:W AO R M L IY
warning:W AO R N IH NG
warrant:W AO R AH N T
warren:W AO R AH N
warrior:W AO R IY ER
wart:W AO R T
wary:W EH R IY
washer:W AA SH ER
wasteful:W EY S T F AH L
watchful:W AA CH F AH L
watchdog:W AA CH D AO G
watchman:W AA CH M AH N
waterfall:W AO T ER F AO L
waterfront:W AO T ER F R AH N T
waterproof:W AO T ER P R UW F
watershed:W AO T ER SH EH D
watery:W AO T ER IY
wavelength:W EY V L EH NG K TH
waxen:W AE K S AH N
wayfarer:W EY F EH R ER
waylay:W EY L EY
wayside:W EY S AY D
wayward:W EY W ER D
weakling:W IY K L IH NG
weakness:W IY K N AH S
wealthy:W EH L TH IY
wean:W IY N
weariness:W IH R IY N AH S
weasel:W IY Z AH L
weaver:W IY V ER
webbing:W EH B IH NG
wedlock:W EH D L AA K
wednesday:W EH N Z D EY
wee:W IY
weekday:W IY K D EY
weekend:W IY K EH N D
weekly:W IY K L IY
weepy:W IY P IY
weigh:W EY
weightless:W EY T L AH S
weighty:W EY T IY
welder:W EH L D ER
welfare:W EH L F EH R
wellspring:W EH L S P R IH NG
welter:W EH L T ER
wench:W EH N CH
western:W EH S T ER N
wetland:W EH T L AE N D
whack:W AE K
whaler:W EY L ER
wharf:W AO R F
wheeze:W IY Z
whelk:W EH L K
whelp:W EH L P
whereas:W EH R AE Z
whereby:W EH R B AY
wherein:W EH R IH N
whereof:W EH R AH V
wherever:W EH R EH V ER
whet:W EH T
whether:W EH DH ER
whey:W EY
whiff:W IH F
whimper:W IH M P ER
whimsical:W IH M Z IH K AH L
whine:W AY N
whinny:W IH N IY
whiplash:W IH P L AE SH
whir:W ER
whirlpool:W ER L P UW L
whirlwind:W ER L W IH N D
whisk:W IH S K
whisker:W IH S K ER
whiskey:W IH S K IY
whistle:W IH S AH L
whiten:W AY T AH N
whittle:W IH T AH L
whiz:W IH Z
whoever:HH UW EH V ER
wholesale:HH OW L S EY L
wholesome:HH OW L S AH M
wholly:HH OW L L IY
whoop:HH UW P
whopper:HH AA P ER
whorl:W AO R L
wick:W IH K
wicker:W IH K ER
wicket:W IH K AH T
widely:W AY D L IY
widespread:W AY D S P R EH D
widget:W IH JH AH T
wield:W IY L D
wig:W IH G
wiggle:W IH G AH L
wigwam:W IH G W AA M
wildcat:W AY L D K AE T
wilderness:W IH L D ER N AH S
wildfire:W AY L D F AY R
wildlife:W AY L D L AY F
wile:W AY L
willful:W IH L F AH L
willing:W IH L IH NG
wilt:W IH L T
wily:W AY L IY
wimp:W IH M P
wince:W IH N S
winch:W IH N CH
windmill:W IH N D M IH L
windowpane:W IH N D OW P EY N
windpipe:W IH N D P AY P
windshield:W IH N D SH IY L D
windward:W IH N D W ER D
windy:W IH N D IY
winery:W AY N ER IY
wingspan:W IH NG S P AE N
winnow:W IH N OW
wintertime:W IH N T ER T AY M
wintry:W IH N T R IY
wiper:W AY P ER
wireless:W AY R L AH S
wiry:W AY R IY
wisely:W AY Z L IY
wishful:W IH SH F AH L
wisp:W IH S P
wispy:W IH S P IY
wistful:W IH S T F AH L
witchcraft:W IH CH K R AE F T
withdraw:W IH DH D R AO
wither:W IH DH ER
withhold:W IH DH HH OW L D
withstand:W IH DH S T AE N D
witty:W IH T IY
wobble:W AA B AH L
woeful:W OW F AH L
wolfhound:W UH L F HH AW N D
womanhood:W UH M AH N HH UH D
womb:W UW M
wombat:W AA M B AE T
wonderful:W AH N D ER F AH L
wonderland:W AH N D ER L AE N D
wondrous:W AH N D R AH S
wont:W OW N T
woo:W UW
woodchuck:W UH D CH AH K
woodland:W UH D L AH N D
woodpecker:W UH D P EH K ER
woodshed:W UH D SH EH D
woodwork:W UH D W ER K
woozy:W UW Z IY
wording:W ER D IH NG
workday:W ER K D EY
worker:W ER K ER
workload:W ER K L OW D
workman:W ER K M AH N
workout:W ER K AW T
workshop:W ER K SH AA P
worldwide:W ER L D W AY D
wormwood:W ER M W UH D
worshipper:W ER SH AH P ER
worthless:W ER TH L AH S
worthwhile:W ER TH W AY L
wouldst:W UH D S T
wrangle:R AE NG G AH L
wrapper:R AE P ER
wrathful:R AE TH F AH L
wreak:R IY K
wren:R EH N
wrestle:R EH S AH L
wretch:R EH CH
wretched:R EH CH AH D
wriggle:R IH G AH L
wring:R IH NG
wrinkle:R IH NG K AH L
writ:R IH T
writhe:R AY DH
wrongdoer:R AO NG D UW ER
wrongful:R AO NG F AH L
wrought:R AO T
wry:R AY
xylophone:Z AY L AH F OW N
yacht:Y AA T
yak:Y AE K
yam:Y AE M
yank:Y AE NG K
yankee:Y AE NG K IY
yap:Y AE P
yardage:Y AA R D IH JH
yardstick:Y AA R D S T IH K
yearbook:Y IH R B UH K
yearling:Y IH R L IH NG
yearly:Y IH R L IY
yeller:Y EH L ER
yelp:Y EH L P
yeoman:Y OW M AH N
yes:Y EH S
yesteryear:Y EH S T ER Y IH R
yew:Y UW
yield:Y IY L D
yodel:Y OW D AH L
yoga:Y OW G AH
yogi:Y OW G IY
yogurt:Y OW G ER T
yoke:Y OW K
yokel:Y OW K AH L
yolk:Y OW K
youngster:Y AH NG S T ER
youthful:Y UW TH F AH L
yowl:Y AW L
yucca:Y AH K AH
yule:Y UW L
zealot:Z EH L AH T
zealous:Z EH L AH S
zebra:Z IY B R AH
zen:Z EH N
zephyr:Z EH F ER
zeppelin:Z EH P AH L AH N
zesty:Z EH S T IY
zigzag:Z IH G Z AE G
zillion:Z IH L Y AH N
zinger:Z IH NG ER
zipper:Z IH P ER
zircon:Z ER K AA N
zither:Z IH DH ER
zombie:Z AA M B IY
zonal:Z OW N AH L
zoo:Z UW
zoology:Z OW AA L AH JH IY
zucchini:Z UW K IY N IY
zydeco:Z AY D AH K OW
acquaintance:AH K W EY N T AH N S
auld:AO L D
forgot:F ER G AA T
lang:L AE NG
syne:S AY N
fairest:F EH R IH S T
jesus:JH IY Z AH S
thou:DH AW
afore:AH F AO R
bonnie:B AA N IY
braes:B R EY Z
gae:G EY
loch:L AA K
lomond:L OW M AH N D
scotland:S K AA T L AH N D
ye:Y IY
yon:Y AA N
nay:N EY
botheration:B AA DH ER EY SH AH N
consolation:K AA N S AH L EY SH AH N
cratur:K R EY CH ER
gout:G AW T
newspaper:N UW Z P EY P ER
physic:F IH Z IH K
poteen:P AA T IY N
alehouse:EY L HH AW S
ben:B EH N
clearer:K L IH R ER
draught:D R AE F T
fairer:F EH R ER
gloaming:G L OW M IH NG
hotter:HH AA T ER
milder:M AY L D ER
purer:P Y UH R ER
softer:S AO F T ER
stronger:S T R AO NG G ER
sweeter:S W IY T ER
thine:DH AY N
trusty:T R AH S T IY
brunel:B R UW N EH L
eoghain:OW AH N
inis:IH N IH SH
mister:M IH S T ER
philosopher:F AH L AA S AH F ER
thames:T EH M Z
an:AE N
caw:K AO
dug:D AH G
evermore:EH V ER M AO R
faltoo:F AO L T UW
farah:F AA R AH
fiddler:F IH D L ER
foundations:F AW N D EY SH AH N Z
hey:HH EY
lasses:L AE S IH Z
norsemen:N AO R S M AH N
pinewood:P AY N W UH D
raltoora:R AO L T UW R AH
riltoo:R IH L T UW
settled:S EH T AH L D
dearest:D IH R IH S T
billowing:B IH L OW IH NG
shenandoah:SH EH N AH N D OW
missouri:M IH Z UH R IY
johnny:JH AA N IY
comrades:K AA M R AE D Z
parting:P AA R T IH NG
sweethearts:S W IY T HH AA R T S
goodnight:G UH D N AY T
wages:W EY JH IH Z
rolling:R OW L IH NG
gently:JH EH N T L IY
winds:W IH N D Z
memry:M EH M R IY
musha:M AH SH AH
duma:D AH M AH
doo:D UW
da:D AA
o:OW
kerry:K EH R IY
farrell:F AE R AH L
deceiver:D IH S IY V ER
jenny:JH EH N IY
jewels:JH UW AH L Z
charges:CH AA R JH IH Z
greensleeves:G R IY N S L IY V Z
discourteously:D IH S K ER CH AH S L IY
delighting:D IH L AY T IH NG
wagered:W EY JH ER D
dreamt:D R EH M T
whatever:W AH T EH V ER
alas:AH L AE S
virginia:V ER JH IH N Y AH
older:OW L D ER
younger:Y AH NG G ER
stranger:S T R EY N JH ER
mountains:M AW N T AH N Z
trees:T R IY Z
roads:R OW D Z
blowing:B L OW IH NG
memories:M EH M ER IY Z
memries:M EH M R IY Z
miners:M AY N ER Z
painted:P EY N T AH D
moonshine:M UW N SH AY N
teardrop:T IY R D R AA P
calls:K AO L Z
reminds:R IH M AY N D Z
driving:D R AY V IH NG
feeling:F IY L IH NG
doh:D OW
amazing:AH M EY Z IH NG
bonny:B AA N IY
banks:B AE NG K S
kilgary:K IH L G AE R IY
dum:D AH M
pistols:P IH S T AH L Z
flow'rs:F L AW R Z
god's:G AA D Z
soul's:S OW L Z
miner's:M AY N ER Z
famed:F EY M D
robed:R OW B D
sighed:S AY D
toned:T OW N D
met:M EH T
woodlands:W UH D L AH N D Z
hamlets:HH AE M L AH T S
crags:K R AE G Z
crying:K R AY IH NG
used:Y UW Z D
asked:AE S K T
danced:D AE N S T
walked:W AO K T
saved:S EY V D
loved:L AH V D
lived:L IH V D
tears:T IH R Z
shoes:SH UW Z
returning:R IH T ER N IH NG
meadows:M EH D OW Z
shines:SH AY N Z
safely:S EY F L IY
gazed:G EY Z D
parted:P AA R T IH D
played:P L EY D
raised:R EY Z D
traded:T R EY D IH D
counted:K AW N T IH D
counting:K AW N T IH NG
covered:K AH V ER D
dreaming:D R IY M IH NG
blooming:B L UW M IH NG
boldly:B OW L D L IY
answered:AE N S ER D
going:G OW IH NG
saying:S EY IH NG
lads:L AE D Z
pairs:P EH R Z
days:D EY Z
times:T AY M Z
years:Y IH R Z
walls:W AO L Z
hills:HH IH L Z
waters:W AO T ER Z
falls:F AO L Z
makes:M EY K S
means:M IY N Z
owned:OW N D
felled:F EH L D
filled:F IH L D
produced:P R AH D UW S T
soviet:S OW V Y EH T
motherland:M AH DH ER L AE N D
republics:R IH P AH B L IH K S
united:Y UW N AY T AH D
friendship:F R EH N D SH IH P
ages:EY JH AH Z
spangled:S P AE NG G AH L D
gleaming:G L IY M IH NG
stripes:S T R AY P S
ramparts:R AE M P AA R T S
gallantly:G AE L AH N T L IY
streaming:S T R IY M IH NG
rockets:R AA K AH T S
bursting:B ER S T IH NG
victorious:V IH K T AO R IY AH S
choicest:CH OY S AH S T
gifts:G IH F T S
pleased:P L IY Z D
laws:L AO Z
o'er:AO R
hailed:HH EY L D
watched:W AA CH T
bombs:B AA M Z
dawn's:D AO N Z
twilight's:T W AY L AY T S
rockets':R AA K AH T S
hath:HH AE TH
christ:K R AY S T
transfigures:T R AE N S F IH G Y ER Z
bom:B AA M
dum:D AH M
ba:B AA
da:D AA
pa:P AA
kuulu:K UW L UW
vaan:V AA N
paasti:P AA S T IY
ieva:Y EH V AH
ievan:Y EH V AH N
oom:UW M
nearer:N IH R ER
raiseth:R EY Z AH TH
knoweth:N OW AH TH
showeth:SH OW AH TH
calleth:K AO L AH TH
befalleth:B IH F AO L AH TH
auf:AW F
der:D EH R
heide:HH AY D AH
blüht:B L YY T
ein:AY N
kleines:K L AY N AH S
blümelein:B L YY M AH L AY N
und:UH N T
das:D AA S
heißt:HH AY S T
erika:EH R IY K AA
heiß:HH AY S
von:F AO N
hunderttausend:HH UH N D ER T T AW Z AH N T
kleinen:K L AY N AH N
bienelein:B IY N AH L AY N
wird:V IH R T
umschwärmt:UH M SH V EH R M T
denn:D EH N
ihr:IY R
herz:HH EH R T S
ist:IH S T
voller:F AO L ER
süßigkeit:Z YY S IH KJ K AY T
zarter:T S AA R T ER
duft:D UH F T
entströmt:EH N T SH T R OE M T
dem:D EY M
blütenkleid:B L YY T AH N K L AY T
heimat:HH AY M AA T
wohnt:V OW N T
mägdelein:M EH K D AH L AY N
dieses:D IY Z AH S
mädel:M EH D AH L
mein:M AY N
treues:T R OY AH S
schätzelein:SH EH T S AH L AY N
glück:G L YY K
wenn:V EH N
heidekraut:HH AY D AH K R AW T
rotlila:R OW T L IY L AA
ge:G AH
ich:IH KJ
zum:T S UH M
gruß:G R UW S
lied:L IY T
`;

let parsedMap: Map<string, PhonemeCode[]> | null = null;

export function getCmuDictionary(): Map<string, PhonemeCode[]> {
  if (parsedMap) return parsedMap;
  const map = new Map<string, PhonemeCode[]>();
  const lines = RAW_DICT.trim().split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const colonIdx = line.indexOf(':');
    if (colonIdx <= 0) continue;
    const word = line.slice(0, colonIdx).trim().toLowerCase();
    const parts = line.slice(colonIdx + 1).trim().split(/\s+/);
    const valid: PhonemeCode[] = [];
    for (const p of parts) {
      if (VALID_PHONEMES.has(p as PhonemeCode)) {
        valid.push(p as PhonemeCode);
      }
    }
    if (valid.length > 0) {
      map.set(word, valid);
    }
  }
  parsedMap = map;
  return map;
}

export function getDictionarySize(): number {
  return getCmuDictionary().size;
}
