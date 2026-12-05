// dictionary.js — every word SPARKSPELL accepts, and the test for it.
//
// BASE_WORDS is a hand-picked list of common English words a player might
// plausibly spell on a 6x6 letter grid. At load time each base word grows
// its regular family (plurals, -ed, -ing, -er, -est, -ly) so "spark"
// also accepts "sparks", "sparked" and "sparking" without listing every
// form by hand. The engine asks isWord(); the grid solver walks WORD_LIST.

const BASE_WORDS = `
ace act add age ago aid aim air ale all alp amp and ant ape apt arc are ark
arm art ash ask ate awe axe bad bag ban bar bat bay bed bee beg bet bid big
bin bit bow box boy bud bug bun bus but buy cab can cap car cat cod cog cop
cow coy cry cub cue cup cut dab dad dam day den dew did die dig dim dip doe
dog dot dry dub due dug dye ear eat eel egg ego elf elk elm end era eve ewe
eye fan far fat fax fed fee few fig fin fir fit fix flu fly foe fog foil
fold folk fond fool foot ford fork form fort foul four free frog from fuel
full fume fund furl fury fuse gain gala game gape garb gasp gate gave gaze
gear gem get gig gin give glad glow glue goal goat goes gold golf gone good
gown grab gram gray grid grin grip grit grow grub gust gut guy gym had hail
hair half hall halt hand hang hard harm harp hash hate haul have haze head
heal heap hear heat heel held helm help herb herd here hero hide high hill
hint hip hire hiss hit hog hold hole holy home hone hood hoof hook hoop hope
horn hose host hour howl huge hull hunt hurt hush hut ice icon idea idle ill
inch ink inn input iron isle item ivy jam jar jaw jazz jean jeep jest jet
jewel job jog join joke jolt joy judge juice jump junk just keen keep kelp
ken key kick kid kin kind king kiss kit knee knew knit knot know lab lace
lack lad lag laid lake lamb lame lamp land lane lap large lark lash last
late lava lawn laws lazy lead leaf leak lean leap lend lens lent less let
lid lie life lift light like limb lime line link lion lip list lit live
load loaf loan lock loft log lone long look loom loop loot lord lore lose
loss lot loud love low luck lump lung lure lush lust lute luxe lynx lyric
mad maid mail main make male mall malt mane many map mare mark marl mars
mash mask mass mast mat mate math maze meal mean meat meet melt memo mend
menu mere mesh mess metal mew mice mild mile milk mill mime mince mind mine
mint mire miss mist mite mix moan mob mock mode mold mole molt monk mood
moon moor moot mop more moss most moth move mow much mud mug mule muse mush
music must mute myth nail name nap nape navy near neat neck need nest net
new next nice nick night nil nine nip nod noise none noon nor norm nose
not note noun now numb nut oak oar oat obey odd ode off oft oil old omen
omit once one onion only onto open opera oral orb orchard order ore organ
other otter ought ounce our out oven over owl own pace pack pact pad page
pail pain paint pair pale palm pan panel panic pant paper par park part pass
past pat patch path patio pause pave paw pay peace peach peak pear peas peat
peck peek peel peer peg pen people pep perk perm pest pet phase phone photo
pick pie pier pig pile pill pilot pin pine pink pint pipe pit pitch pity
pivot place plaid plain plan plane plant plate play plea plead please pleat
pledge plot plow pluck plug plum plunge plus ply poem poet point poise poke
polar pole police policy polish poll pond pony pool poor pop pore pork port
pose post pot pouch pound pour pout powder power praise prank pray preach
press prey price pride prime print prior prism prize probe prod profit prong
proof prop prose proud prove prowl prune pry psalm puddle puff pull pulp
pulse pump punch pupil pure purge purr purse push put putt puzzle quack
quail quake qualm quart quay queen quell quench query quest queue quick
quiet quilt quit quiz quota quote race rack radar radio raft rage raid rail
rain raise rake rally ram ramp ranch random range rank rant rap rare rash
rasp rat rate raven raw ray reach react read real realm reap rear reason
rebel recall recess recipe reckon record red reed reef reel refer refine
reform refuse regal region regret reign rein relax relay relic rely remain
remedy remind remote render rent repel reply report rest result retire
return reveal review reward rhyme rib rice rich rid ride ridge rifle right
rigid rim rind ring rinse riot ripe rise risk rival river rivet road roam
roar roast robe robin rock rod rogue role roll roof rook room root rope
rose rosy rot rough round rouse route rove row royal rub rude rue rug ruin
rule rumble rumple run rung rural rush rust rut ruth rye sable sack sad safe
saga sage said sail saint sake salad sale salmon salon salt same sample sand
sane sang sap sash sat sauce save savor saw say scale scan scar scare scarf
scene scent scheme school science scoop scope scorch score scorn scout
scowl scrap screen screw script scrub sculpt sea seal seam search season
seat second secret sect seed seek seem seep seer seize select sell send
sense sent sept sequel serve set seven sever sew shade shaft shake shale
shall shame shape share shark sharp shave shawl shear shed sheen sheep
sheer sheet shelf shell shift shine ship shire shirk shirt shock shoe shone
shoot shop shore shorn short shot shout shove show shred shrew shriek shrill
shrine shrink shrub shrug shuck shun shunt shut shy sick side sieve sigh
sight sign signal silk sill silly silver sin since sine sing sink sip sir
siren sister sit site six size skate sketch skew skid skill skim skin skip
skirt skit skull slab slack slam slang slap slash slate sled sleek sleep
sleet slice slick slide slight slim slime sling slink slip slit slog slope
slot slow slug slum slump slung slunk slur slush sly smack small smart smash
smear smell smelt smile smirk smite smith smock smoke smooth smote smudge
smug snail snake snap snare snarl snatch sneak sneer sneeze snide sniff
snip snipe snore snort snout snow snub snug soak soap soar sob soccer sock
soda sofa soft soggy soil solar sold sole solid solo solve some son song
soon soot soothe sore sorry sort soul sound soup sour south space spade
spain span spare spark spasm spawn speak spear speck speed spell spend
spent sperm sphere spice spick spider spill spin spine spiral spire spite
splash split spoil spoke sponge spool spoon sport spot spout sprain sprawl
spray spread spree sprig spring sprint sprout spruce sprung spun spur spy
squab squad squall square squash squat squeak squeal squeeze squid squint
squire squirm squirt stab stack staff stage stain stair stake stale stalk
stall stamp stand staple stare stark start stash state static station statue
stay stead steak steal steam steel steep steer stem step stern stew stick
stiff still sting stink stint stir stitch stock stoke stole stomp stone
stood stool stoop stop store stork storm story stout stove stow strap
straw stray streak stream street stress stretch strewn stride strife strike
string strip strive stroke stroll strong struck structure struggle strum
strung strut stub stuck stud study stuff stumble stump stun stunt sturdy
style suave subdue subject submit suburb succeed such suck sudden sue suet
sugar suggest suit suite sulk sullen sum summer summit summon sun sunk
sunny super supper supply supreme sure surf surge surly surpass surplus
survey survive suspect sustain swab swag swallow swam swamp swan swap swarm
swash swat sway swear sweat sweep sweet swell swept swift swim swing swipe
swirl switch swivel swollen swoon swoop sword swore sworn swum swung syllable
symbol syrup system table tack taco tact tail taint take tale talk tall
tally talon tame tan tang tangle tank tap tape tar target tarn tart task
taste tasty tat taunt taut tavern tax tea teach teak teal team tear tease
teem teen teethe tell temper temple tempt ten tend tenor tense tent term
tern terrace test tether text than thank thaw theater theft their theme
then theory there these they thick thief thigh thin thing think third this
thorn thorough those though thought thousand thread threat three threw
thrift thrill thrive throat throne throng throttle through throw thrust
thud thumb thump thunder thus thwart thyme tick ticket tide tidy tie tier
tiger tight tile till tilt timber time timid tin tinge tinker tint tiny
tip tire tissue titan title toast today toddle toe toffee toga toil token
told toll tomato tomb tome ton tone tongs tongue tonic too took tool tooth
top topic torch tore torn torrent torso tortoise toss total tote touch
tough tour tout tow towel tower town toy trace track trade trail train
trait tramp trance trap trash travel tray tread treat tree trek tremble
trench trend tress trial tribe trick tried trifle trigger trim trio trip
trite trod troop trophy trot troth trouble trough trounce troupe trout
trove truce truck true truly trump trunk trust truth try tube tuck tuft
tug tulip tumble tune tunnel turf turkey turn turret turtle tutor tweak
tweed tweet twelve twenty twice twig twin twine twinkle twirl twist twitch
twitter two type typhoon typical ugly ulcer ultimate umber umbrella unable
unaware uncle uncover under undo unfair unfold unhappy union unique unit
unite unity universe unjust unknown unless unlike unlock until unwind
unzip update upgrade uphold upon upper upset urban urge usage use used
useful usual utensil utmost utter vacant vacuum vague vain vale valid
valley valve van vapor vary vase vast vault veer veil vein velvet vendor
vent verb verdict verge verse version very vessel vest veteran veto vex
vial vice vicious victory video view vigil vigor villa village vine vintage
viola violin viral virtue virus visa vise visible vision visit visual vital
vivid vocal vogue voice void volcano volt volume vote vouch vow vowel
voyage wade wafer wag wage wagon wail waist wait wake walk wall walnut
waltz wand wane want war ward ware warm warn warp warrant wash wasp waste
watch water wave waver wax way weak wealth weapon wear weary weave web
wedge weed week weep weigh weird welcome weld well welt wench went were
west wet whale wharf what wheat wheel whelp when where which whiff while
whim whine whip whirl whisk whisper whistle white whittle whiz whole whom
whoop whose why wick wide widow width wield wife wild will wilt wily win
wince winch wind window wine wing wink winner winter wipe wire wisdom wise
wish wisp wit witch with wither within without witness witty wives wizard
wobble woe wok woke wolf woman wonder wood wool word wore work world worm
worry worse worship worst worth would wound woven wrap wrath wreak wreck
wren wrest wretch wriggle wring wrinkle wrist write writhe wrong wrote
wrung wry xray yard yarn yawn year yearn yeast yell yellow yelp yen yes
yesterday yet yield yodel yoga yoke yolk yonder yore you young your youth
yowl yoyo zeal zealous zebra zen zero zest zigzag zinc zip zone zoom
fast happy angry hungry thirsty ready easy busy pretty funny early busy
above abroad absent absorb absurd abuse access accident account accuse
achieve acid acquire across action active actor actual adapt address admit
adult advance advice advise affair afford afraid after again agent agree
ahead alarm album alert alike alive alley allow almost alone aloud alpha
already also alter always amazed amount amuse anchor ancient anger angle
angry animal ankle announce annual another answer antique anxiety apart
apology appear apple apply appoint approve apricot arch argue arise armor
around arrange arrest arrive arrow article artist ashamed aside asleep
aspect assault asset assign assist assume assure athlete atlas attach
attack attempt attend attract auction audio august aunt author autumn
average avoid awake award aware awful awkward axis baby back badge baggage
balance balcony ball bamboo banana bandage bank banner barber bargain barn
barrel barrier base basic basket battle beach bean bear beat beauty become
bedroom beetle before behave behind belief bell belong below belt bench
berry beside best betray better between beyond bicycle bid bill biology
bird birth bit bite bitter blade blame blank blast blaze bleed blend bless
blind block blood bloom blossom blouse blue blunt blur blush board boast
boat body boil bold bolt bomb bond bone bonus book boost boot border borrow
boss bother bottle bottom bounce bound bowl brain branch brave bread break
breath breeze brick bride brief bright bring brisk broad broken broom
brother brow brown brush bubble bucket budget build bullet bundle burden
burger burst bury bush business butter button buyer cabin cable cage cake
calculate calm camera camp canal cancel cancer candle cannon canvas canyon
capable capital captain capture carbon career careful carpet carrot carry
cart case cash castle casual catch cattle cause cave ceiling celebrate
cell cement center century cereal certain chain chair chalk champion chance
change channel chaos chapter charge charm chart chase cheap check cheese
chef cherry chess chest chicken chief child chill chimney choice choose
chop chorus circle citizen civil claim clap clarify clash class claw clay
clean clear clerk clever click cliff climb clinic clock close cloth cloud
club clue coach coast code coffee coin cold collapse collect college color
column combat come comfort comic command comment common company compare
compete complain complete compose compound computer conceal concept concert
concrete condition conduct confess confide confirm conflict confuse congratulate
connect conquer consent consist constant consult contact contain content
contest context continent continue contract contrast control convert cook
cool copper copy coral core corn corner correct cost cotton couch count
county couple course cousin cover crack craft crash crater crawl crazy
cream create credit creek crew cricket crime crisp critic crop cross crouch
crowd crucial cruel cruise crumb crunch crush crystal culture cupboard
curious current curtain curve cushion custom cycle dad daily dairy damage
dance danger dare dark darling dash data date daughter dawn dead deal dear
debate debt decade decide declare decorate decrease defeat defend define
degree delay delight deliver demand dense deny depart depend deposit depth
derive describe desert design desk despair despite destroy detail detect
develop device devote diagram dial diamond diary dice dictionary die diet
differ dig digital dignity dilemma dinner direct dirt dirty disagree
disappear discipline discount discover discuss disease dish dismiss display
distance distant distinct disturb ditch dive divide divorce dizzy doctor
document dog doll domain donate donkey donor door dose double doubt dove
down dozen draft drag drain drama draw dream dress drift drill drink drip
drive drop drown drum dry duck dude due dull dump dusk dust duty dwarf
dwell dynamic eager eagle early earn earth ease east easy eat echo ecology
economy edge edit educate effort egg either elbow elder elect elegant
element elephant elevator elite else embark embody embrace emerge emotion
employ empty enable enact encounter end enemy energy engine enhance enjoy
enough enroll ensure enter entire entry envelope episode equal equip era
erase erect errand error erupt escape essay essence estate esteem estimate
ethics evening event every evidence evil exact exam example excess exchange
excite excuse exercise exhaust exhibit exile exist exit expand expect
expense expert explain explode explore export expose express extend extra
eye fabric face faculty fade fail faint faith fall false fame family famous
fan fancy far farm fashion fast fate father faucet fault favor fear feast
feather feature february federal fee feed feel fellow female fence festival
fetch fever few fiber fiction field fierce figure file fill film filter
final finance find fine finger finish fire firm first fiscal fish fit
fitness fix flag flame flash flat flavor flee fleet flesh flex flight
float flock flood floor flour flow fluent fly foam focus fog foil fold
folk follow fond food fool foot force forest forget fork form formal format
former fortune forward found fountain fox fraction fragile frame free freeze
frequent fresh friction friend frog from front frost frown frozen fruit
fuel full fun fund funny fur furniture further future gadget gain galaxy
gallery game gap garage garden garlic garment gas gate gather gaze gear
gem gender general genius genre gentle genuine gesture ghost giant gift
giggle ginger giraffe girl give glad glance glare glass glide glimpse
globe glory glove glow glue goal goat goddess gold golf good gorgeous
govern grab grace grade grain grand grant grape graph grasp grass grateful
grave gravy great green greet grief grin grip grocery ground group grow
grudge grunt guard guess guest guide guilt guitar gun habit habitat hair
half hall halt hamster hand handle hang happen happy harbor hard harm harsh
harvest hat hatch hate haul have hazard head health heart heat heaven heavy
hedge heel height helicopter helmet help hence herb hero hesitate hidden
high highway hill hint hip hire history hit hobby hockey hold hole holiday
hollow holy home honest honey honor hook hope horizon horn horror horse
host hotel hour house hover however huge human humor hunt hurry hurt
husband hybrid hygiene hymn ice icon idea ideal identify idle ignore ill
image imagine immense immune impact imply import impose improve impulse
inch include income increase index indicate indoor industry infant inflate
inform ingredient initial inject injury inner input inquiry insect inside
insist inspect inspire install instant instead insult intact intake intend
intense interact interest interior internal interpret interrupt interval
interview introduce invent invest invite involve iron island isolate issue
item ivory jacket jaguar january jar jazz jeans jelly jewel job join joint
joke journal journey joy judge juice jump jungle junior junk just kangaroo
keen keep kernel key kick kid kidney kind kingdom kiss kit kitchen kite
knee knife knock know label labor lace lack ladder lady lake lamp land
landscape lane language lantern lap large laser last late laugh laundry
lava law lawn lawsuit layer lazy lead leaf league lean learn leather leave
lecture left leg legal leisure lemon lend length lens lesson letter level
liberty library license life lift light like limb limit line link lion
liquid list listen little live lizard load loan lobby lobster local locate
lock logic lonely long look loose lord lose loss lot loud lounge love loyal
luggage lumber lunar lunch luxury lyric machine mad magic magnet maid mail
main major make male mall manage mango manner mansion manual maple marble
march margin marine mark market marriage mask mass master match material
math matrix matter maximum maze meadow meal mean measure meat mechanism
media medicine medium meet melody melt member memory mention menu mercy
mere merge merit merry mesh message metal method middle might mild milk
mill mimic mind mine minimum minor mint minute miracle mirror misery miss
mission mistake mix mobile mode model modest modify mom moment monitor
monkey monster month mood moon moral more morning mosquito mother motion
motor motto mountain mouse mouth move movie much mud multiple muscle museum
music must mutual myself mystery myth nail naive name napkin narrow nasty
nation native nature near neat necessary neck need negative neglect negotiate
neighbor neither nerve nest net network neutral never new news next nice
night noble nod noise nominate noodle noon nor normal north nose notable
note nothing notice notion novel now nuclear number nurse nut oak obey
object obscure observe obtain obvious occasion occupy occur ocean odd off
offer office often oil okay old olive olympic omit once one onion online
only open opera opinion opponent oppose optic option orange orbit orchard
order ordinary organ origin other otter outdoor outer output outside oval
oven over overall owe owl own owner oxygen oyster pace pack paddle page
pain paint pair palace palm panda panel panic panther paper parade parent
park parrot party pass passage passenger passion past patch path patient
pattern pause pave pay peace peanut pearl peasant peculiar peel peer pen
pencil pension people pepper perceive perfect perform perfume perhaps
period permanent permit person pet phase phone photo phrase physical piano
pick picnic picture piece pig pigeon pile pilot pine pink pioneer pipe
pirate pitch pizza place plain plan plane planet plant plastic plate play
please pledge plenty plot plug plunge poem poet point polar police policy
polish polite poll pond pony pool popular portion pose position possess
possible post potato pottery poverty powder power practical praise predict
prefer prepare present preserve president press pretty prevent price pride
priest primary prime principal print prior prison private prize problem
process produce profit program project promise prompt proof proper property
prosper protect proud prove provide public pudding pull pulp pulse pumpkin
punch pupil purchase purity purpose pursue push put puzzle pyramid quality
quantum quarter queen query quest quick quiet quilt quit quiz quote rabbit
race rack radar radio rail rain raise rally ramp ranch random range rapid
rare rate rather raven raw reach react read ready real realm rear reason
rebel recall receive recent recipe record recycle reduce reflect reform
refuse regard region register regret regular reject relax release rely
remain remark remember remind remote remove render rent repair repeat
replace reply report require rescue resemble reserve resident resist
resource respect respond rest restaurant restore restrict result resume
retain retire return reveal revenue review reward rhythm rib ribbon rice
rich ride rifle right rigid ring riot ripple rise risk ritual rival river
road roast robot robust rock rocket romance roof rookie room rose rough
round route royal rub rude rug rule run rural rush rust ruth sacred sad
saddle safe sail salad salary sale salon salt salute same sample sanction
sand satisfy sauce sausage save say scale scan scare scatter scene schedule
scheme scholar school science scissors score scout scrap screen script
scrub sculpt sea search season seat second secret section secure seed seek
seem segment seize select sell semester send senior sense sentence separate
series serious serve session set settle seven severe sew shade shadow shaft
shake shallow share shark sharp shed shell sheriff shield shift shine ship
shirt shock shoe shoot shop shore short shot shoulder shout shove show
shower shut shy sick side sigh sight sign signal silence silk silly silver
similar simple sin since sing single sink sir sister situate six size ski
skill skin skirt sky slam sleep slice slide slight slim slogan slot slow
small smart smile smoke smooth snack snail snake snap snare snow soak soap
soccer social sock soda sofa solar soldier solid solution solve some son
song soon sophisticated sorry sort soul sound soup source south space spare
spatial speak special species speed spell spend sphere spice spider spike
spin spine spirit split spoil sponsor spoon sport spot spring square squash
squeeze squirrel stable stadium staff stage stair stake stamp stand star
stare start state station statue stay steady steak steal steel steep steer
stem step stereo stick still sting stock stomach stone stool story stove
straight strange strap strategy stream street stress stretch strict strike
string strip stroke strong structure student studio study stuff style
subject submit substance succeed such sudden suffer sugar suggest suit
summer sun super supply support supreme sure surface surge surprise surround
survey survive suspect sustain swallow swamp swap swarm swear sweat sweep
sweet swift swim swing switch symbol symptom syrup system table tackle
tactic tag tail take tale talent talk tall tank tap tape target task taste
tattoo tax taxi teach team tear tech teen tell temperature temple tempo ten
tend tennis tense tent term terrible test text thank theater theme theory
therapy there thermal thick thief thin thing think third thorough thought
thousand threat three thrive throat through throw thumb ticket tide tidy
tie tiger tight tile till timber time tin tiny tip tire tissue title toast
tobacco today toe together toilet token tomato tomorrow tone tongue tonight
tool tooth top topic torch tornado tortoise toss total touch tough tour
toward towel tower town toy trace track trade tradition traffic trail train
transfer transform transit translate transmit transport trap travel tray
tread treasure treat treaty tree trend trial tribe trick trigger trim trip
triumph troop tropical trouble truck true trumpet trust truth try tube
tuition tumble tuna tunnel turkey turn turtle tutor twelve twenty twice
twin twist two type typical ugly ultimate umbrella unable uncle uncover
undergo uniform union unique unit universe unknown unlock until unusual
update upgrade uphold upper upset urban urge usage use useful usual utility
vacant vacuum vague valid valley valve van vanish vapor variety various
vary vast vegetable vehicle velvet vendor venture venue verb verdict version
very vessel veteran viable vibrate vicious victory video view village
vintage vinyl violate violet violin virtual virus visible vision visit
visual vital vivid vocal voice volcano volume vote voyage vulnerable wage
wagon waist wait wake walk wall walnut wander want ward warm warn wash
waste watch water wave way weak wealth weapon wear weather weave wedding
week weigh weird welcome welfare well west wet whale what wheat wheel when
where whip whisper white whole whom whose wide wife wild will win window
wine wing winner winter wipe wire wisdom wise wish witness wolf woman
wonder wood wool word work world worry worship worth wound wrap wreck
wrestle wrinkle wrist write wrong yard yarn year yellow yesterday yield
yoga young youth zebra zero zone zoo zoom
`.split(/\s+/).filter(Boolean);

// growFamily adds the regular inflections of one base word to the set:
// plural -s/-es, past -ed, -ing, comparative -er/-est and adverb -ly,
// with the usual spelling adjustments (drop a silent e, double a final
// consonant after a short vowel, turn consonant+y into -ies/-ier/-ily).
function growFamily(set, word) {
  set.add(word);
  const last = word[word.length - 1];
  const beforeLast = word[word.length - 2] || "";
  const endsE = last === "e";
  const endsY = last === "y" && !"aeiou".includes(beforeLast);
  const shortCvc = word.length <= 5 && /[^aeiou][aeiou][^aeiouwxy]$/.test(word);
  const stemE = endsE ? word.slice(0, -1) : word;
  const stemDouble = shortCvc ? word + last : word;
  const stemY = endsY ? word.slice(0, -1) + "i" : word;

  if (/(s|x|z|ch|sh)$/.test(word)) set.add(word + "es");
  else if (endsY) set.add(stemY + "es");
  else set.add(word + "s");

  // Words ending in a vowel other than e ("you", "ski") take no
  // -ed/-ing family here; comparatives stay with short words, where
  // English actually forms them.
  const vowelTail = "aiou".includes(last);
  if (!vowelTail) {
    if (endsE) set.add(word + "d");
    else if (endsY) set.add(stemY + "ed");
    else set.add(stemDouble + "ed");
    set.add((shortCvc ? stemDouble : stemE) + "ing");
    if (word.length <= 6 && !/(s|x|z|ch|sh)$/.test(word)) {
      set.add(endsY ? stemY + "er" : (shortCvc ? stemDouble : stemE) + "er");
      set.add(endsY ? stemY + "est" : (shortCvc ? stemDouble : stemE) + "est");
    }
  }
  set.add(endsY ? stemY + "ly" : word + "ly");
}

const WORD_SET = new Set();
for (const base of BASE_WORDS) growFamily(WORD_SET, base);

// WORD_LIST is every accepted form, sorted, for the grid solver to walk.
export const WORD_LIST = [...WORD_SET].sort();

// isWord answers the only question the engine asks of the dictionary:
// may the player submit this string of letters as a word?
export function isWord(candidate) {
  return WORD_SET.has(String(candidate).toLowerCase());
}

// dictionarySize reports how many forms the player can find, for the
// how-to-play panel and the self-test.
export function dictionarySize() {
  return WORD_SET.size;
}
