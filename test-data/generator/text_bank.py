"""Hand-written Norwegian sentence bank for the synthetic interview dataset.

Every sentence is a template. "{a|b|c}" picks one alternative at random, and
"{BY}" is replaced by the respondent's study city. Sentences are tagged with:

- themes:  the planted theme codes the sentence expresses (empty = neutral)
- kind:    "explicit" (names the topic), "implicit" (only hints at it),
           "trap" (shares words with a theme but does NOT express it),
           or "neutral"
- trap_for: for traps, the theme whose words it borrows
- only_q:  restrict the sentence to these question numbers
- needs:   a background condition the respondent must meet ("job")
"""

from dataclasses import dataclass, field


@dataclass(frozen=True)
class Sentence:
    template: str
    themes: tuple = ()
    kind: str = "neutral"
    trap_for: str = ""
    only_q: tuple = ()
    needs: str = ""


def explicit(theme, template, **kw):
    return Sentence(template, themes=_codes(theme), kind="explicit", **kw)


def implicit(theme, template, **kw):
    return Sentence(template, themes=_codes(theme), kind="implicit", **kw)


def trap(theme, template, **kw):
    return Sentence(template, kind="trap", trap_for=theme, **kw)


def neutral(template, **kw):
    return Sentence(template, kind="neutral", **kw)


def _codes(theme):
    return tuple(theme.split("+"))


# ---------------------------------------------------------------------------
# Interview guide: interdisciplinarity (tverrfaglighet) in higher education
# ---------------------------------------------------------------------------

QUESTIONS = {
    1: "Kan du fortelle litt om studiet ditt, og hvor tverrfaglig du opplever at det er?",
    2: "Kan du beskrive et emne eller prosjekt der du har samarbeidet med studenter fra andre fag? Hvordan var det?",
    3: "Hvordan opplever du undervisningen og vurderingen i de tverrfaglige delene av studiet?",
    4: "Hva tror du tverrfaglighet betyr for deg videre, i studiene eller i arbeidslivet?",
    5: "Hvis du kunne endre én ting ved hvordan studiet ditt jobber med tverrfaglighet, hva ville det vært?",
    6: "Er det noe annet du vil legge til før vi avslutter?",
}


# ---------------------------------------------------------------------------
# Planted themes
# ---------------------------------------------------------------------------

@dataclass(frozen=True)
class Theme:
    code: str
    name: str
    definition: str
    strength: str          # "sterk", "middels", "svak", "svært svak"
    base_rate: float       # chance that an interview carries the theme
    mentions: tuple        # (min, max) answers per interview that mention it
    question_weights: dict  # how likely each question is to bring it up
    sentences: list = field(default_factory=list)
    parent: str = ""       # set for sub-themes, e.g. "T4" for "T4.1"

    @property
    def top_code(self):
        return self.parent or self.code


THEMES = [
    Theme(
        "T1", "Fagspråk som kolliderer",
        "Fagene bruker ulike begreper og ulikt fagspråk. Studentene snakker forbi "
        "hverandre og bruker mye tid på å forstå hva de andre mener.",
        "sterk", 0.36, (1, 3), {1: 1, 2: 6, 3: 2, 4: 1, 5: 2, 6: 1},
        [
            explicit("T1", "Vi brukte {flere uker|halve prosjektet|altfor lang tid} bare på å bli enige om hva ordene betydde."),
            explicit("T1", "Når {økonomene|informatikerne|juristene|sosiologene|ingeniørene} sier «modell», mener de noe helt annet enn vi gjør."),
            explicit("T1", "Det var som å snakke {to forskjellige språk|forbi hverandre} hele tida."),
            explicit("T1", "Jeg skjønte rett og slett ikke fagbegrepene de andre brukte, og {turte ikke å spørre|følte meg dum som måtte spørre}."),
            explicit("T1", "Hvert fag har sin egen sjargong, og ingen tok ansvar for å oversette."),
            explicit("T1", "Vi trodde vi var enige, men så viste det seg at vi mente helt forskjellige ting med «{kvalitet|effekt|bærekraft|data|bruker}»."),
            explicit("T1", "Jeg måtte {forklare|definere} de mest grunnleggende begrepene fra faget mitt {om og om igjen|hver gang vi møttes}."),
            explicit("T1", "De andre syntes vi {fra samfunnsfag|fra humaniora|fra helsefag} snakket {veldig vagt|i svevende ord}, og vi syntes de var {altfor tekniske|altfor firkantede}."),
            explicit("T1", "Det største hinderet var ikke faget, men språket. Vi manglet et felles vokabular."),
            explicit("T1", "Det hadde hjulpet med en ordliste eller noe, så vi visste hva hverandre mente."),
            explicit("T1", "Misforståelsene handlet nesten alltid om begreper, ikke om at vi var uenige i sak."),
            explicit("T1", "At vi fikk tid i starten til å bli enige om begrepene, før vi gikk i gang med selve oppgaven.", only_q=(5,)),
            explicit("T1", "En felles innføring i hvordan de ulike fagene snakker og tenker. Det hadde spart oss for {mye|mange} misforståelser.", only_q=(5,)),
            implicit("T1", "Halve møtet gikk med til å diskutere hva vi egentlig mente med {problemstillingen|oppgaveteksten}."),
            implicit("T1", "Jeg nikket og smilte, men jeg forsto ærlig talt {bare halvparten|ikke så mye}."),
            implicit("T1", "Rapporten vår ble et slags lappeteppe, der hver del var skrevet for sitt eget publikum."),
            implicit("T1", "Hver gang jeg sa noe, ble det stille, og så måtte jeg si det på en annen måte."),
        ],
    ),
    Theme(
        "T2", "Skjev arbeidsfordeling og gruppekonflikter",
        "Samarbeidet i de tverrfaglige gruppene er ujevnt: noen gjør mest, noen "
        "faller av, og det blir konflikter som er vanskelige å ta opp.",
        "sterk", 0.33, (1, 3), {1: 0, 2: 7, 3: 3, 4: 1, 5: 2, 6: 1},
        [
            explicit("T2", "Det endte med at {to|tre} av oss gjorde {nesten |}hele jobben, mens resten {forsvant|bare var med på navnet}."),
            explicit("T2", "Studentene fra det andre faget hadde ikke emnet som obligatorisk, så de prioriterte det ikke."),
            explicit("T2", "Vi hadde en {ganske |}stor konflikt i gruppa om hvem som skulle gjøre hva."),
            explicit("T2", "Det var vanskelig å si fra når noen ikke bidro, for vi kjente jo ikke hverandre."),
            explicit("T2", "Noen i gruppa {tok over alt|bestemte alt}, og vi andre ble bare sittende og se på."),
            explicit("T2", "Jeg ble sittende med {all skrivingen|alt det praktiske|ansvaret for rapporten} fordi ingen andre tok det."),
            explicit("T2", "Gruppearbeid på tvers av fag er fint i teorien, men i praksis blir det ofte {gratispassasjerer|noen som henger seg på}."),
            explicit("T2", "Vi hadde ulike ambisjoner. Noen ville ha A, andre ville bare bestå."),
            explicit("T2", "Det tok {flere uker|en hel måned} før samarbeidet i gruppa fungerte."),
            explicit("T2", "At gruppene fikk hjelp til å lage en avtale om arbeidsfordeling fra starten av.", only_q=(5,)),
            explicit("T2", "At hver enkelt ble vurdert for sin egen innsats, og ikke bare gruppa samlet.", only_q=(5,)),
            implicit("T2", "Jeg satt oppe til {tre|fire} på natta før innleveringen og skrev ferdig delene til de andre."),
            implicit("T2", "Meldingene i gruppechatten ble liggende ubesvart i {flere dager|en uke}."),
            implicit("T2", "På siste møte dukket det opp en person jeg aldri hadde sett før."),
            implicit("T2", "Det ble mye sukking og himling med øynene på møtene."),
        ],
    ),
    Theme(
        "T3", "Uklar vurdering",
        "Studentene vet ikke hvem som vurderer, etter hvilke kriterier, eller hvilken "
        "fagtradisjon oppgaven skal følge. Veiledere fra ulike fag gir ulike beskjeder.",
        "sterk", 0.30, (1, 3), {1: 0, 2: 2, 3: 7, 4: 0, 5: 3, 6: 1},
        [
            explicit("T3", "Vi visste ikke hvem som skulle vurdere oss, eller etter hvilke kriterier."),
            explicit("T3", "Sensoren kom fra {det andre faget|et helt annet fag}, og vurderte oppgaven ut fra sine egne standarder."),
            explicit("T3", "Vurderingskriteriene var så generelle at de kunne betydd hva som helst."),
            explicit("T3", "Vi fikk {to helt ulike|motstridende} beskjeder fra veilederne fra hvert sitt fag."),
            explicit("T3+T2", "Alle i gruppa fikk samme karakter, selv om innsatsen var veldig ulik."),
            explicit("T3", "Det var uklart om vi skulle skrive {som en vitenskapelig artikkel|som en rapport|som et essay}, for fagene har ulike tradisjoner."),
            explicit("T3", "Jeg vet fortsatt ikke helt hvorfor vi fikk {C|D|B}."),
            explicit("T3", "Lærerne fra de ulike fagene virket ikke enige seg imellom om hva en god oppgave var."),
            explicit("T3", "Tydelige vurderingskriterier som alle fagene står bak.", only_q=(5,)),
            explicit("T3", "At én person hadde ansvaret for vurderingen, og kunne svare på spørsmål om den.", only_q=(5,)),
            implicit("T3", "Den ene veilederen ville ha mer teori, den andre ville ha mer data. Vi prøvde å gjøre begge fornøyde."),
            implicit("T3", "Vi leste {emnebeskrivelsen|læringsutbyttebeskrivelsen} {fem ganger|mange ganger} uten å bli klokere."),
            implicit("T3", "Karakteren kom uten noen begrunnelse, og da vi spurte, ble vi sendt fram og tilbake mellom to institutter."),
        ],
    ),
    # T4 is one theme with three sub-themes: the KIND of benefit students see.
    # Each sub-theme is planted mostly in one faculty (see generate.theme_chance).
    Theme(
        "T4.1", "Gevinst: nye perspektiver og personlig vekst",
        "Studenten ser verdien i det som skjer inni en selv: nye perspektiver, "
        "mer selvinnsikt og et nytt blikk på eget fag.",
        "middels", 0.10, (1, 2), {1: 2, 2: 2, 3: 1, 4: 7, 5: 2, 6: 1},
        [
            explicit("T4.1", "Jeg ble mer bevisst på mine egne antakelser, og på hvorfor jeg tenker som jeg gjør."),
            explicit("T4.1", "Det åpnet øynene mine for at det finnes helt andre måter å forstå verden på."),
            explicit("T4.1", "Jeg har vokst {mye|ganske mye} som person av å møte folk som tenker så annerledes."),
            explicit("T4.1", "Jeg fikk et nytt blikk på mitt eget fag, nesten som å se det utenfra."),
            explicit("T4.1", "Det har gjort meg mer ydmyk, rett og slett."),
            explicit("T4.1", "For meg handler det mest om å bli et mer reflektert menneske, ikke om jobb."),
            explicit("T4.1", "Jeg tror jeg har blitt bedre til å tåle at det finnes flere riktige svar."),
            explicit("T4.1", "Mer rom for å reflektere over hva vi lærer om oss selv når vi møter andre fag.", only_q=(5,)),
            implicit("T4.1", "Jeg har begynt å lese ting jeg aldri ville tatt i før, {filosofi|økonomi|biologi} og sånt."),
            implicit("T4.1", "Etter emnet stiller jeg andre spørsmål til tekstene jeg leser."),
            implicit("T4.1", "Jeg tenker ofte på det prosjektet, mest på hva det gjorde med meg."),
        ],
        parent="T4",
    ),
    Theme(
        "T4.2", "Gevinst: lærer å samarbeide",
        "Studenten ser verdien i å lære å samarbeide med folk med annen bakgrunn, "
        "som forberedelse til team i arbeidslivet.",
        "middels", 0.10, (1, 2), {1: 2, 2: 3, 3: 1, 4: 7, 5: 2, 6: 1},
        [
            explicit("T4.2", "Det viktigste jeg lærte, var å samarbeide med folk som har en helt annen bakgrunn."),
            explicit("T4.2", "Jeg tror arbeidsgivere {ser etter|setter pris på} folk som kan samarbeide på tvers av fag."),
            explicit("T4.2", "Jeg har blitt mye bedre til å lytte og til å møte folk halvveis."),
            explicit("T4.2", "Det er nyttig å ha øvd på å samarbeide med folk som tenker annerledes enn en selv."),
            explicit("T4.2", "I jobben jeg vil ha, kommer jeg til å jobbe i team med folk fra mange fag, så dette er god trening."),
            explicit("T4.2", "Jeg lærte å forhandle fram en løsning når vi var uenige, og det tar jeg med meg videre."),
            explicit("T4.2", "Man lærer å fordele roller, og å stole på at andre kan ting man ikke kan selv."),
            explicit("T4.2", "Mer trening i samarbeid, gjerne med veiledning i hvordan grupper fungerer.", only_q=(5,)),
            implicit("T4.2", "I de fleste jobber sitter folk med ulik bakgrunn sammen hver dag, så det er jo sånn virkeligheten er."),
            implicit("T4.2", "I jobbintervjuet ble jeg spurt om hvordan jeg takler uenighet i en gruppe, og da hadde jeg et godt eksempel."),
        ],
        parent="T4",
    ),
    Theme(
        "T4.3", "Gevinst: praktisk anvendelse og ekte problemer",
        "Studenten ser verdien i å bruke kunnskapen på konkrete, virkelige problemer "
        "og lage løsninger som faktisk brukes.",
        "middels", 0.10, (1, 2), {1: 2, 2: 4, 3: 1, 4: 6, 5: 2, 6: 1},
        [
            explicit("T4.3", "Det var første gang det føltes som at vi løste et ekte problem, og ikke bare en oppgave."),
            explicit("T4.3", "Prosjektet med {kommunen|en bedrift|sykehuset} var det mest lærerike jeg har gjort på hele studiet."),
            explicit("T4.3", "Det er først når teorien møter et konkret problem at jeg skjønner hva den er god for."),
            explicit("T4.3", "Store problemer som {klima|energi|matsikkerhet} kan ikke løses av ett fag alene. Du trenger både teknologien og menneskene."),
            explicit("T4.3", "Vi laget en prototyp som faktisk ble testet, og det var veldig motiverende."),
            explicit("T4.3", "Jeg {fikk sommerjobb|fikk jobbtilbud} blant annet fordi jeg hadde vært med på et tverrfaglig prosjekt."),
            explicit("T4.3", "Det ble tydelig hvordan det vi lærer kan brukes i virkeligheten."),
            explicit("T4.3", "Mer av det, egentlig. Flere prosjekter med ekte oppdragsgivere.", only_q=(5,)),
            implicit("T4.3", "Da vi presenterte for {kommunen|oppdragsgiveren}, sa de at de faktisk skulle bruke forslaget vårt."),
            implicit("T4.3", "Vi fikk teste løsningen vår ute i felt, og den virket {faktisk|nesten}."),
        ],
        parent="T4",
    ),
    Theme(
        "T5", "Tverrfaglighet som pynt",
        "Det tverrfaglige oppleves som påklistret eller overfladisk: noe ledelsen har "
        "bestemt, uten ekte samarbeid mellom fagene.",
        "middels", 0.18, (1, 2), {1: 5, 2: 2, 3: 3, 4: 1, 5: 3, 6: 1},
        [
            explicit("T5", "Det føles som at tverrfaglighet er noe {ledelsen|universitetet} har bestemt, uten at noen har tenkt gjennom hvorfor."),
            explicit("T5", "Det tverrfaglige emnet føltes {litt påklistret|som et alibi}, uten noen sammenheng med resten av studiet."),
            explicit("T5", "Vi satt egentlig bare i samme rom. Det var ikke ordentlig samarbeid mellom fagene."),
            explicit("T5", "Tverrfaglighet har blitt et moteord som står i alle strategier."),
            explicit("T5", "Det var mest sånn at hvert fag holdt sin forelesning, og så måtte vi koble det sammen selv."),
            explicit("T5", "Jeg skjønner ikke helt hvorfor vi har det emnet, og jeg tror ikke foreleserne gjør det heller."),
            explicit("T5", "Enten gjøre det ordentlig, eller droppe det. Nå blir det verken fugl eller fisk.", only_q=(5,)),
            implicit("T5", "Tre forelesere fra tre institutter, og ingen av dem hadde snakket sammen på forhånd."),
            implicit("T5", "Det står mange fine ord i emnebeskrivelsen, men lite av det merket vi i praksis."),
            implicit("T5", "Vi hadde én felles samling i starten, og så gikk alle tilbake til sitt."),
        ],
    ),
    Theme(
        "T6", "Uro for egen faglig identitet",
        "Studenten er redd for å bli generalist uten dybde, og usikker på hva hen "
        "egentlig er utdannet som.",
        "svak", 0.11, (1, 1), {1: 3, 2: 0, 3: 1, 4: 6, 5: 2, 6: 1},
        [
            explicit("T6", "Jeg er redd for å bli en generalist som kan litt om alt og ikke mye om noe."),
            explicit("T6", "Noen ganger lurer jeg på hva jeg egentlig er utdannet som."),
            explicit("T6", "Jeg merker at jeg savner dybden i mitt eget fag."),
            explicit("T6", "Det er vanskelig å forklare arbeidsgivere hva jeg kan, når utdanningen min er så sammensatt."),
            explicit("T6", "Jeg må først bli god i mitt eget fag før jeg kan bidra med noe på tvers."),
            explicit("T6", "Mer tid til å bli trygg i eget fag før det tverrfaglige kommer inn.", only_q=(5,)),
            implicit("T6", "Når folk spør hva jeg studerer, vet jeg aldri helt hva jeg skal svare."),
            implicit("T6", "De andre i gruppa visste akkurat hva de stod for, mens jeg følte meg litt utvannet."),
        ],
    ),
    Theme(
        "T7", "Praktiske hindringer",
        "Timeplaner, campus, semesterstruktur og systemer passer ikke sammen på tvers "
        "av fakulteter, og det gjør samarbeidet tungvint.",
        "svak", 0.08, (1, 1), {1: 1, 2: 5, 3: 2, 4: 0, 5: 3, 6: 1},
        [
            explicit("T7", "Timeplanene våre passet ikke sammen, så vi fant nesten aldri et tidspunkt å møtes."),
            explicit("T7", "Det andre instituttet ligger på {en annen campus|andre siden av byen}, så det ble mye reising."),
            explicit("T7", "Fagene har ulik semesterstruktur, så den ene gruppa hadde eksamen midt i prosjektet."),
            explicit("T7", "Emnet ga ulikt antall studiepoeng på de ulike studiene, så noen fikk mer uttelling enn andre for den samme jobben."),
            explicit("T7", "Vi måtte bruke to læringsplattformer, fordi fakultetene hadde hvert sitt system."),
            explicit("T7", "En felles timeplan, med faste dager satt av til det tverrfaglige.", only_q=(5,)),
            implicit("T7", "Vi endte opp med møter på Teams klokka åtte om kvelden, for det var det eneste tidspunktet alle kunne."),
        ],
    ),
    Theme(
        "T8", "Status og hierarki mellom fag",
        "Noen fag får mer makt og blir tatt mer på alvor enn andre i de tverrfaglige "
        "gruppene.",
        "svært svak", 0.04, (1, 1), {1: 0, 2: 5, 3: 2, 4: 1, 5: 1, 6: 1},
        [
            explicit("T8", "Det var tydelig at noen fag ble sett på som viktigere enn andre i gruppa."),
            explicit("T8", "Medisinstudentene tok styringen {med en gang|fra første dag}, og vi andre ble litt satt til side.", needs="not_medicine"),
            explicit("T8", "Når jeg sa noe fra mitt fag, ble det avfeid som {synsing|myke greier}.", needs="soft"),
            explicit("T8", "Det føles som at {de harde fagene|realfagene} blir tatt mer på alvor enn oss som kommer fra {samfunnsfag|humaniora}.", needs="soft"),
            implicit("T8", "Det var alltid de samme to som fikk siste ordet, og det var ikke tilfeldig hvilket studium de gikk på."),
        ],
    ),
]


PARENT_THEMES = {"T4": "Gevinster ved tverrfaglighet"}


# ---------------------------------------------------------------------------
# Neutral sentences and traps, per question
# ---------------------------------------------------------------------------

NEUTRAL = {
    1: [
        neutral("Jeg går {ÅR} året på {PROGRAM}."),
        neutral("Studiet er ganske tradisjonelt lagt opp, med mest forelesninger og seminarer."),
        neutral("Vi har hatt ett tverrfaglig emne så langt, ellers er det mest vårt eget fag."),
        neutral("Det er nok mer tverrfaglig enn jeg trodde da jeg begynte."),
        neutral("Jeg valgte studiet fordi jeg {var interessert i faget|hadde hørt mye bra om det|ville ha et bredt studium}."),
        neutral("Det er et ganske bredt studium, med innslag fra flere fag."),
        neutral("Jeg vet ikke helt hva som regnes som tverrfaglig, egentlig."),
        neutral("Vi har noen gjesteforelesere fra andre fag innimellom."),
        neutral("Det er et profesjonsstudium, så det meste handler om å bli god i yrket.", needs="profession"),
        neutral("Første året var ganske likt for alle, og så har vi spesialisert oss etter hvert."),
        neutral("Jeg har {ett|to} valgemner fra andre fakulteter, og det har vært interessant."),
        neutral("Vi har mye praksis, så det er ikke bare teori.", needs="profession"),
        neutral("Jeg tok et år på et annet studium før jeg begynte her."),
        neutral("Mange av emnene bygger på hverandre, så det henger ganske godt sammen."),
        trap("T6", "Jeg har alltid likt faget mitt veldig godt, og det har ikke endret seg."),
        trap("T5", "Instituttet har en ny strategi, men den har jeg ikke satt meg inn i."),
    ],
    2: [
        neutral("Vi var {fire|fem|seks} stykker fra {to|tre|fire} ulike studier."),
        neutral("Prosjektet varte {et halvt semester|hele høsten|i seks uker}."),
        neutral("Oppgaven var å lage et forslag til {hvordan kommunen kunne få flere unge til å reise kollektivt|et bedre pasientforløp for eldre|et opplegg for skolehager|en app som skal redusere matsvinn}."),
        neutral("Vi møttes {én gang i uka|to ganger i uka} og jobbet ellers hver for oss."),
        neutral("Det var et ganske stort prosjekt, med både skriftlig rapport og presentasjon."),
        neutral("Jeg husker ikke alle detaljene, det er en stund siden nå."),
        neutral("Vi skulle levere en rapport på rundt {tjue|tretti|førti} sider til slutt."),
        neutral("Jeg var den eneste fra mitt studium på gruppa."),
        neutral("Vi hadde en kontaktperson {i kommunen|i en bedrift|på sykehuset} som vi møtte et par ganger."),
        neutral("Gruppene ble satt sammen av emneansvarlig, vi fikk ikke velge selv."),
        neutral("Vi presenterte for hele kullet på slutten."),
        trap("T2", "Gruppa vår fordelte oppgavene tidlig, og det fungerte {veldig bra|helt fint}."),
        trap("T1", "Det var mange nye begreper i starten, men det er jo sånn det er å lære noe nytt."),
        trap("T8", "Medisinstudentene vi samarbeidet med var veldig hyggelige og lette å jobbe med.", needs="not_medicine"),
    ],
    3: [
        neutral("Undervisningen var stort sett grei."),
        neutral("Noen av forelesningene var veldig gode, andre var litt for generelle."),
        neutral("Vi hadde veiledning {annenhver uke|én gang i uka}, og det var nyttig."),
        neutral("Det var mye selvstudium og gruppearbeid, og ikke så mye vanlig undervisning."),
        neutral("Canvas-siden var litt rotete, men vi fant det vi trengte."),
        neutral("Vi hadde felles forelesninger for alle, og så egne seminarer for hver gruppe."),
        neutral("Vurderingen var en {gruppeeksamen|prosjektrapport og en muntlig presentasjon|mappe med flere innleveringer}."),
        neutral("Det var bestått eller ikke bestått, så det var ikke så mye press."),
        neutral("Jeg synes undervisningen var omtrent som i andre emner."),
        neutral("Vi hadde noen workshops som var ganske morsomme."),
        trap("T3", "Eksamen i emnet er en muntlig presentasjon av prosjektet i desember."),
        trap("T7", "Timeplanen var klar i god tid, så det var lett å planlegge."),
    ],
    4: [
        neutral("Det er vanskelig å si, jeg har ikke tenkt så mye på det."),
        neutral("Jeg tror ikke det har så mye å si, egentlig."),
        neutral("Jeg skal {ta master|jobbe noen år først|kanskje ta en doktorgrad}, så vi får se."),
        neutral("Det kommer vel an på hva slags jobb jeg ender opp i."),
        neutral("Jeg håper å jobbe med {forskning|rådgivning|undervisning|utvikling} etter hvert."),
        neutral("Jeg tenker mest på å bli ferdig, ærlig talt."),
        neutral("Det er nok mer relevant for noen yrker enn andre."),
        neutral("Jeg har ikke bestemt meg for hva jeg vil jobbe med ennå."),
        neutral("Sikkert noe, men det er vanskelig å sette ord på."),
        trap("T4.3", "Jeg har sommerjobb i kommunen, men den har lite med studiet å gjøre."),
    ],
    5: [
        neutral("Bedre kaffe i kantina, haha."),
        neutral("Flere grupperom som faktisk er ledige."),
        neutral("Jeg vet ikke helt, egentlig. Jeg er ganske fornøyd."),
        neutral("Mer praksis og mindre teori."),
        neutral("Mindre pensum, kanskje."),
        neutral("At det var mer valgfrihet i hvilke emner vi tar."),
        neutral("Jeg har egentlig ikke noe konkret å foreslå."),
        neutral("Bedre lokaler, kanskje. Mange av rommene er ganske slitne."),
    ],
    6: [
        neutral("Nei, tror ikke det."),
        neutral("Nei, det var vel det."),
        neutral("Nei, jeg synes du dekket det meste."),
        neutral("Bare at det er fint at noen spør, egentlig."),
        neutral("Hmm, nei. Ikke som jeg kommer på nå."),
    ],
}

# Spoken-language starts for the first sentence of an answer.
OPENERS = ["", "", "", "", "Altså, ", "Hmm, ", "Ja, ", "Tja, ", "Ehm, ", "Ja, nei, ",
           "Det er et godt spørsmål. "]

# Only words that keep normal word order (no verb-second inversion).
CONNECTORS = ["", "", "", "", "", "", "Og ", "Og ", "Men ", "Ja, og "]

# Spoken hedges that can close a sentence.
TAILS = [", tror jeg", ", egentlig", ", for å være ærlig", ", liksom",
         ", på en måte"]

# Opening for a theme that is raised in the final "anything else" question.
LAST_WORD_INTRO = ["Ja, kanskje én ting. ", "Bare én ting, egentlig. ",
                   "Ja, jeg glemte å si noe. "]
