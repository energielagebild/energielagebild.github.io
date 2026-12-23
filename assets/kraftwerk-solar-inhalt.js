/* Texte, Kennzahlen, Quellen und Betriebsmodell zum Solarpark (3D-Modell in kraftwerk-solar.js). */
export const PV_QUELLEN = {
  jk: ['JinkoSolar, Datenblatt Tiger Neo JKM560-580N-72HL4-BDV', 'https://jinkosolar.com/uploads/JKM560-580N-72HL4-BDV-F6-EN.pdf'],
  hw: ['Huawei, Datenblatt SUN2000-330KTL-H1', 'https://solar.huawei.com/de/products/sun2000-330ktl-h1/specs/'],
  sts: ['Huawei, Datenblatt Trafostation JUPITER-3000K-H1', 'https://www.photomate.eu/photomate-download/26'],
  zsw: ['ZSW, Flächeninanspruchnahme PV-Freiflächenanlagen, Update 2024', 'https://www.zsw-bw.de/fileadmin/user_upload/Flaecheninanspruchnahme_PV-FFA__Update_2024.pdf'],
  uba: ['UBA, Photovoltaik-Freiflächenanlagen (2026)', 'https://www.umweltbundesamt.de/themen/klima-energie/erneuerbare-energien/photovoltaik/photovoltaik-freiflaechenanlagen'],
  ise: ['Fraunhofer ISE, Aktuelle Fakten zur Photovoltaik in Deutschland (9.12.2026)', 'https://www.ise.fraunhofer.de/content/dam/ise/de/documents/publications/studies/aktuelle-fakten-zur-photovoltaik-in-deutschland.pdf'],
  rsc: ['RSC Advances 2024, Simulation einer n-TOPCon-Zelle', 'https://pubs.rsc.org/en/content/articlehtml/2024/ra/d4ra03286a'],
  sfz: ['Solar Fabrik, Zelltechnologien', 'https://www.solar-fabrik.de/wp-content/downloads/broschueren/Solar-Fabrik_Zelltechnologien.pdf'],
  w42: ['42watt, Halbzellen-Solarmodule', 'https://42watt.de/magazin/halbzellen-solarmodule'],
  car: ['C.A.R.M.E.N. e.V., Leitfaden Freiflächenanlagen', 'https://www.carmen-ev.de/wp-content/uploads/2022/04/Leitfaden_Freiflaechenanlagen.pdf'],
  lfl: ['LfL Bayern, Beweidung von PV-Anlagen mit Schafen', 'https://www.lfl.bayern.de/mam/cms07/publikationen/daten/informationen/beweidung-pv-anlagen-schafe_lfl-information.pdf'],
  reg: ['Regionetz (Aachen), Anschlussbedingungen Mittelspannung 2023', 'https://www.regionetz.de/fileadmin/regionetz/content/Dokumente/TAB/TAB_MS_2023_Regionetz.pdf'],
};

const MODULE = 6760, KWP = MODULE * 0.58, WR = 10;

export const PV = {
  id: 'pv', kWp: KWP,
  firmen: [['Module', 'JinkoSolar'], ['Wechselrichter und Trafostation', 'Huawei']],
  name: 'Solarpark',
  modell: 'Ein Trafo-Block · 6.760 Module · 3,9 MWp',
  kurz: 'Ein kompletter Solarpark-Block: 260 Modultische speisen zehn Wechselrichter, eine Trafostation hebt die Spannung auf 20.000 Volt. Kleine Parks bestehen aus genau einem solchen Block, große aus Dutzenden. Er startet mit dem Wetter, das gerade in Aachen herrscht. Klick auf ein Bauteil oder einen Punkt, das Modul und die Zelle lassen sich öffnen.',
  kpi: [['3,9', 'MWp', 'Modulleistung'], ['3,0', 'MW', 'Wechselrichter'], ['6.760', '', 'Module'], ['3,5', 'ha', 'Fläche im Zaun']],
  fakten: [
    ['Spannung auf dem Weg', 'Zelle 0,6 V, String 1.100 V (Gleichstrom), Wechselrichter 800 V, Netz 20.000 V (Drehstrom)'],
    ['Flächenbedarf neuer Parks', '0,88 ha je MW (2024), 2006 noch rund 4 ha'],
    ['Ertrag neuer Anlagen', 'ca. 900 bis 1.100 kWh je kWp und Jahr'],
    ['Dieser Block im Jahr', 'ca. 3.700 MWh, Strom für gut 1.000 Haushalte mit je 3.500 kWh (berechnet)'],
    ['Verhältnis DC zu AC', '1,31: mehr Module als Wechselrichterleistung'],
    ['Freiflächen-PV in Deutschland', 'knapp 40 GW auf rund 52.000 ha (Ende 2025)'],
    ['Wetter und Leistung', 'aktuell für Aachen berechnet, die Anlage selbst steht dort nicht'],
    ['Vorbild', 'kein einzelner Park, Geräte und Module nach Datenblatt'],
  ],
  order: ['modul', 'zelle', 'dose', 'gestell', 'string', 'wechselrichter', 'kabel', 'trafostation', 'uebergabe', 'netz', 'wetter', 'zaun'],
  inner: [],
  src: ['jk', 'hw', 'sts', 'zsw'],
  teile: {
    modul: {
      t: 'Solarmodul', k: 'Das Herzstück: 144 halbe Zellen zwischen zwei Glasscheiben.',
      p: [
        'Das Modul öffnet sich in seine Schichten. Zwischen zwei Scheiben aus je 2 mm Glas liegen die Zellen, eingebettet in zwei klare Kunststofffolien. Unter Hitze verschmelzen die Folien mit Zellen und Glas zu einem dichten Paket. Der Alurahmen schützt die Kanten und trägt die Last von Wind und Schnee.',
        'Die gelben Streifen zeigen den Strom in technischer Richtung, im Modul also vom Minus- zum Pluspol. Immer 24 Halbzellen liegen in einer Schleife hintereinander, je eine Schleife in der oberen und eine in der unteren Modulhälfte. Diese beiden arbeiten parallel, und drei solche Paare liegen in Reihe. Jede Halbzelle führt nur den halben Strom, und weil die Verluste mit dem Quadrat des Stroms wachsen, sinken sie in den Zellverbindern auf ein Viertel.',
        'Das Modul ist bifazial: Auch die Rückseite ist aus Glas und nutzt Licht, das der Boden zurückwirft. Wärme kostet dagegen Leistung, je Grad über 25 °C knapp 0,3 %. Bei 60 °C heißen Zellen fehlen so rund 10 %.',
      ],
      z: [['Leistung', '580 Wp (Standard-Testbedingungen)'], ['Wirkungsgrad', '22,45 %'], ['Maße / Masse', '2.278 × 1.134 × 30 mm / 32 kg'], ['Spannung / Strom im Bestpunkt', '42,59 V / 13,62 A'], ['Leerlaufspannung', '51,47 V'], ['Temperaturkoeffizient', '−0,29 % Leistung je K'], ['Zulässige Last', '5.400 Pa Schnee, 2.400 Pa Wind'], ['Leistungsgarantie', '30 Jahre, höchstens 0,4 % Verlust pro Jahr'], ['Im Modell', 'Schichtabstände stark vergrößert']],
      q: ['jk', 'sfz', 'ise'],
    },
    zelle: {
      t: 'Solarzelle unter der Lupe', k: 'Hier wird aus Licht Strom, in einer Siliziumscheibe dünner als eine Visitenkarte.',
      p: [
        'Der Schnitt zeigt eine TOPCon-Zelle, wie sie heute in den meisten neuen Modulen steckt. Trifft ein Lichtteilchen mit genug Energie auf das Silizium (mindestens 1,12 eV), löst es ein Elektron aus seiner Bindung. Zurück bleibt ein Loch, das sich wie eine positive Ladung bewegt. Blaues Licht wird schon ganz oben geschluckt, rotes dringt tiefer ein. Langwelliges Infrarot hat zu wenig Energie und geht einfach hindurch.',
        'Damit Strom fließt, müssen die beiden getrennt werden, bevor sie sich wieder finden. Vorn sitzt eine hauchdünne, mit Bor dotierte Schicht. Dort sammeln sich die Löcher (+), Elektronen kommen kaum hinein. Hinten kommen Elektronen (−) durch ein Tunneloxid von nur etwa 1,5 nm in eine Schicht aus Polysilizium. Sie tunneln hindurch, und an der sauber abgedeckten Oberfläche gehen kaum Ladungen verloren. Das ist der Trick dieser Bauart.',
        'Silberfinger sammeln die Ladungen ein. Die Elektronen laufen außen herum durch Kabel und Netz und treffen vorn wieder auf die Löcher. Diese Richtung zeigen die blauen Streifen. Die technische Stromrichtung ist umgekehrt festgelegt, außen von Plus nach Minus. Die kleinen Pyramiden auf der Oberfläche und die blaue Schicht sorgen dafür, dass möglichst wenig Licht zurückgeworfen wird.',
      ],
      z: [['Halbzelle', 'ca. 182 × 91 mm'], ['Dicke', 'ca. 0,13 bis 0,15 mm'], ['Spannung', 'rund 0,6 V im Betrieb'], ['Bandlücke Silizium', '1,12 eV, entspricht Licht bis ca. 1.100 nm'], ['Tunneloxid', 'ca. 1 bis 1,5 nm'], ['Antireflexschicht', 'Siliziumnitrid, ca. 70 nm'], ['Theoretische Grenze', 'gut 29 % für Silizium'], ['Im Modell', 'Schichtdicken nicht maßstäblich, Teilchen als Symbole']],
      q: ['rsc', 'sfz', 'ise'],
    },
    dose: {
      t: 'Anschlussdosen und Bypass-Dioden', k: 'Die Rückseite des Moduls: Hier geht der Strom hinaus, und hier wird Schatten abgefangen.',
      p: [
        'Das Modul dreht dir seine Rückseite zu. In der Mitte sitzen drei kleine Dosen, in jeder eine Diode. Sie gehört zu einem Drittel des Moduls. Normalerweise sperrt sie, und durch sie fließt kein Strom.',
        'Liegt ein Teilstrang im Schatten, wie hier das dunkle Drittel, würde er den Strom des ganzen Strings ausbremsen, denn alle Module hängen hintereinander. Die verschatteten Zellen würden dann sogar Leistung schlucken und heiß werden. Die Diode wird leitend und führt den Strom vorbei. Das Modul verliert ein Drittel seiner Spannung, der Rest des Strings arbeitet weiter.',
        'Die Halbzellen helfen zusätzlich: Trifft der Schatten nur die untere Modulhälfte, zum Beispiel morgens durch die Reihe davor, liefert die obere weiter.',
      ],
      z: [['Dosen / Dioden', '3 / 3, je eine für 48 Halbzellen'], ['Schutzart', 'IP68'], ['Leitungen', '4 mm², Plus 400 mm, Minus 200 mm'], ['Rückstromsicherung', 'höchstens 30 A'], ['Höchste Systemspannung', '1.500 V'], ['Im Modell', 'Bauform der Dosen vereinfacht']],
      q: ['jk', 'w42', 'sfz'],
    },
    gestell: {
      t: 'Unterkonstruktion', k: 'Hält die Module im passenden Winkel zur Sonne, meist ganz ohne Beton.',
      p: [
        'Von unten nach oben: Eine Ramme treibt verzinkte Stahlpfosten in den Boden. Darauf liegen schräge Sparren, abgestützt durch Streben, darauf quer die Pfetten. Auf ihnen halten Klemmen die Module am Rahmen fest. Am Ende der Laufzeit zieht man die Pfosten wieder heraus.',
        'Zwei Module stehen hochkant übereinander, um 20° nach Süden geneigt. Der höchste Jahresertrag läge bei gut 30°. Flachere Reihen werfen aber kürzere Schatten und dürfen enger stehen, so passt mehr Leistung auf den Hektar.',
        'Der Abstand ist ein Kompromiss. Ab etwa 30° Sonnenhöhe ist hier jede Reihe mittags schattenfrei. Kurz vor Weihnachten steht die Sonne in Deutschland mittags nur rund 15° hoch, dann liegt fast das untere Drittel jeder Reihe im Schatten der Reihe davor. Weil die Module eines Tisches in Reihe hängen, bricht der Ertrag aus direktem Licht dabei auf etwa die Hälfte ein. Die Rechnung für Aachen berücksichtigt das.',
      ],
      z: [['Tisch', '2 Module übereinander, 13 nebeneinander, ca. 15 m lang'], ['Neigung', '20° nach Süden'], ['Rammtiefe', 'meist 1 bis 2 m'], ['Unterkante', '0,8 m, damit Schafe darunter passen'], ['Reihenabstand', '7 m von Reihe zu Reihe (Modell)'], ['Freie Gasse', '2,7 m (berechnet)'], ['Material', 'verzinkter Stahl, Klemmen aus Aluminium']],
      q: ['car', 'lfl', 'zsw'],
    },
    string: {
      t: 'Strings und Solarkabel', k: '26 Module in Reihe ergeben gut 1.100 Volt Gleichspannung.',
      p: [
        'Die Module sind durchsichtig, damit du die Verkabelung siehst. In Reihe addieren sich die Spannungen, der Strom bleibt gleich. Ein String aus 26 Modulen liefert im Bestpunkt rund 1.107 V und 13,6 A, also etwa 15 kW. Hier bildet jeder Tisch genau einen String: unten hin, oben zurück. Im dicken Bündel liegen Plus- und Minusleiter nebeneinander, dort zeigen die Streifen nur, wohin die Energie fließt.',
        'Mehr Module gehen nicht. Kälte erhöht die Spannung, und an einem klaren Wintermorgen dürfen die 1.500 V, für die Module und Wechselrichter gebaut sind, nicht überschritten werden.',
        'Die Kabel sind doppelt isoliert und UV-fest. Sie hängen gebündelt unter den Tischen und laufen am Weg im Kabelkanal zum nächsten Wechselrichter. Lose Schlaufen darf es nicht geben, sonst knabbern Schafe daran.',
      ],
      z: [['Module je String', '26'], ['Strings im Park', '260, je Wechselrichter 26'], ['Spannung im Bestpunkt', 'ca. 1.107 V (berechnet)'], ['Leerlauf bei −10 °C', 'ca. 1.455 V, Grenze 1.500 V (berechnet)'], ['Strom', '13,6 A bei voller Sonne'], ['Kabel', '4 mm² am Modul, danach meist 6 mm² (üblich)']],
      q: ['jk', 'hw', 'lfl'],
    },
    wechselrichter: {
      t: 'Wechselrichter', k: 'Macht aus Gleichstrom netzfähigen Drehstrom. Zehn Stück stehen am Weg.',
      p: [
        'Links kommen 26 Strings an. Sechs MPP-Tracker suchen ständig den Punkt, an dem Spannung mal Strom am größten ist. Er verschiebt sich mit Licht und Temperatur. Der Tracker ändert die Spannung ein wenig und prüft, ob die Leistung steigt oder fällt.',
        'Der Zwischenkreis aus Kondensatoren puffert die Energie. Dann schalten Leistungshalbleiter die Gleichspannung tausende Male pro Sekunde um. Mal bleiben sie länger an, mal kürzer. Filterdrosseln glätten dieses Muster zu Sinuskurven mit 50 Hz. Das geschieht dreimal, für jede Phase einmal. Die drei Wechselspannungen sind um je 120 Grad versetzt, zusammen heißen sie Drehstrom. Die Anzeige über dem Gerät zeigt alle drei Phasen, stark verlangsamt. Wechselstrom pendelt hin und her, die Energie wandert trotzdem nur in eine Richtung: Das zeigen die farbigen Streifen, die in jeder Phase zeitversetzt aufleuchten. Verloren geht dabei nur gut ein Prozent, die Wärme führen Kühlrippen und Lüfter ab.',
        'Der Wechselrichter ist bewusst kleiner als seine Module. In der Mittagsspitze regelt er ab (Clipping): Er stellt eine höhere Spannung ein, dann liefern die Module weniger Strom. Dafür läuft er den Rest des Jahres besser ausgelastet. Außerdem stützt er das Netz mit Blindleistung.',
      ],
      z: [['Leistung', '300 kW Nennleistung, max. 330 kVA'], ['Wirkungsgrad', 'max. 99,0 %, europäisch gewichtet 98,8 %'], ['MPP-Tracker / Eingänge', '6 / 28'], ['DC-Spannung', '500 bis 1.500 V'], ['AC-Spannung / Strom', '800 V zwischen den Phasen, dreiphasig / 217 A je Phase'], ['Maße / Masse', '1.048 × 732 × 395 mm / 112 kg'], ['Schutzart', 'IP66'], ['Im Modell', 'Anordnung im Inneren vereinfacht']],
      q: ['hw'],
    },
    kabel: {
      t: 'Kabelgraben', k: 'Zehn Drehstromkabel bringen 800 Volt zur Trafostation.',
      p: [
        'Der Weg ist hier aufgeschnitten. Die Kabel liegen im Sandbett, damit kein Stein den Mantel verletzt. Darüber kommt ein gelbes Warnband. Wer später gräbt, trifft zuerst auf das Band.',
        'Jedes Kabel führt drei Phasen mit je 217 A. Bei 150 m Länge und Aluminiumleitern mit 240 mm² gehen rund 1 % der Spannung verloren, beim entferntesten Gerät mit knapp 200 m etwas mehr. Darum steht die Trafostation möglichst nah an den Wechselrichtern, und darum arbeiten große Geräte mit 800 statt 400 V: doppelte Spannung, halber Strom, ein Viertel der Verluste.',
      ],
      z: [['Kabel', '10, eines je Wechselrichter'], ['Spannung', '800 V, dreiphasig'], ['Strom', '217 A je Phase'], ['Leiter', 'Aluminium, ca. 240 mm² (Annahme, hängt von Boden und Zahl der Kabel ab)'], ['Tiefe', 'ca. 0,7 m (Modell)'], ['Spannungsfall auf 150 m', 'ca. 0,9 % bei 20 °C, 1,1 % bei 70 °C Leitertemperatur (berechnet)']],
      q: ['hw'],
    },
    trafostation: {
      t: 'Trafostation', k: 'Hebt 800 Volt auf 20.000 Volt, damit der Strom weit kommt.',
      p: [
        'Die Station kommt fertig verkabelt im 20-Fuß-Container. Links sitzt die Niederspannung: Jeder Wechselrichter hat einen eigenen Schalter, dahinter folgen Sammelschiene und Hauptschalter mit bis zu 2.900 A.',
        'In der Mitte steht der Öltransformator. Der Strom in der einen Wicklung magnetisiert den Eisenkern, und das wechselnde Magnetfeld erzeugt in der zweiten Wicklung eine 25-mal höhere Spannung. Elektrisch verbunden sind die Wicklungen nicht. Das Öl isoliert und trägt die Wärme zu den Kühlrippen, ganz ohne Pumpe. Darunter fängt eine Wanne das Öl auf, falls etwas undicht wird.',
        'Rechts liegt die Mittelspannungs-Schaltanlage. Bei 20 kV fließen für 3 MW nur noch 87 A je Phase, auf der 800-V-Seite sind es rund 2.170 A.',
      ],
      z: [['Leistung', '3.300 kVA bei 40 °C'], ['Spannung', '800 V auf 20 kV'], ['Maße', '6.058 × 2.896 × 2.438 mm'], ['Masse', 'unter 15 t'], ['Kühlung', 'Öl und Luft, beides ohne Antrieb (ONAN)'], ['Abgänge', '11 Schalter zu 400 A, hier 10 belegt'], ['Im Modell', 'Anordnung im Inneren vereinfacht']],
      q: ['sts', 'hw'],
    },
    uebergabe: {
      t: 'Übergabestation', k: 'Hier endet der Park und beginnt das Netz.',
      p: [
        'Das kleine Betonhaus steht an der Grundstücksgrenze. Die Reihenfolge der Felder ist vorgegeben: zuerst das Netz, dann Übergabe und Messung, dann der Park. An der Übergabestelle wechselt die Zuständigkeit vom Netzbetreiber zum Parkbetreiber.',
        'Der Zähler erfasst die Energie in Viertelstundenwerten, danach wird abgerechnet. Schutzgeräte überwachen Spannung und Frequenz. Gerät das Netz aus dem Rahmen, zum Beispiel unter 47,5 Hz, trennen sie den Park ab.',
        'Über Fernwirktechnik kann der Netzbetreiber die Leistung drosseln, wenn eine Leitung überlastet ist.',
      ],
      z: [['Spannung', '20 kV (Bemessung 24 kV)'], ['Strom bei Volllast', 'ca. 87 A je Phase (berechnet)'], ['Messung', 'Lastgang in 15-Minuten-Werten'], ['Unterfrequenzschutz', '47,5 Hz'], ['Überspannungsschutz', '1,2-fache Spannung, Auslösung nach 0,3 s'], ['Tiefe des Anschlusskabels', 'mindestens 0,7 m']],
      q: ['reg', 'car'],
    },
    netz: {
      t: 'Netzanschluss', k: 'Vom Abzweigmast fließt der Strom ins regionale 20-kV-Netz.',
      p: [
        'Ein Block dieser Größe speist direkt in die Mittelspannung ein. Das Erdkabel steigt am Mast hoch und geht oben auf die drei Leiterseile. Mittags versorgt der Park die Dörfer der Umgebung, der Überschuss fließt über das nächste Umspannwerk ins 110-kV-Netz.',
        'Große Parks bauen ihr eigenes Umspannwerk. Wo der Anschluss möglich ist, legt der Netzbetreiber fest. Das muss nicht der nächste Mast sein, und die Leitung dorthin zahlt meist der Betreiber.',
        'Oft ist dieser Anschluss der Engpass. Deshalb werden Solarparks immer öfter mit Batteriespeichern kombiniert, die den Mittagsstrom in den Abend verschieben.',
      ],
      z: [['Spannung', '20 kV, im Umspannwerk 110 kV'], ['Anschluss an Mittelspannung', 'ca. 135 kW bis 36 MW, je nach Leitung oft deutlich weniger'], ['Stromgestehungskosten', 'ca. 4 bis 7 ct/kWh (neue Parks)'], ['Masten', 'Holz, ca. 11 m hoch (Modell)']],
      q: ['car', 'ise'],
    },
    wetter: {
      t: 'Wetterstation und Überwachung', k: 'Misst, wie viel Sonne ankommt, und prüft so den ganzen Park.',
      p: [
        'Unter den kleinen Glaskuppeln sitzen Pyranometer. Eines misst waagerecht, eines in Modulneigung, eines schaut nach unten und erfasst das Licht vom Boden für die Modulrückseiten. Dazu kommen Temperatur und Wind.',
        'Daraus rechnet die Überwachung, was die Anlage liefern müsste. Das Verhältnis aus tatsächlichem und theoretischem Ertrag heißt Performance Ratio. Fällt es in einem Teil des Parks plötzlich ab, ist meist ein String gestört, ein Wechselrichter ausgefallen oder Schmutz und Schnee liegen auf den Modulen.',
        'Kameras an den Ecken sichern das Gelände, denn Kupferkabel und Module sind begehrtes Diebesgut. Beleuchtet ist ein Solarpark nachts normalerweise nicht.',
      ],
      z: [['Messgrößen', 'Einstrahlung, Temperatur, Wind'], ['Performance Ratio', '80 bis 90 % im Jahresmittel'], ['Standard-Testbedingungen', '1.000 W/m², 25 °C Zelle']],
      q: ['ise'],
    },
    zaun: {
      t: 'Fläche, Schafe und Zaun', k: 'Unter den Modulen wächst Wiese, und Schafe übernehmen das Mähen.',
      p: [
        'Ein Solarpark braucht heute weniger als einen Hektar je Megawatt, 2006 waren es noch rund vier. Grund sind bessere Module und engere Reihen. Die Module überdecken hier knapp die Hälfte der Fläche.',
        'Schafe kommen überall hin, auch unter die Tische. Sie wirbeln keinen Staub auf und schleudern keine Steine gegen das Glas. Dafür muss die Unterkante der Module mindestens 80 cm hoch liegen.',
        'Der Zaun lässt unten rund 15 cm frei, damit Igel und Hasen durchkommen. Ein Elektrodraht innen hält Lämmer drinnen und Füchse draußen (im Modell weggelassen). Hecken rahmen den Park ein, im Süden bleiben sie niedrig, damit sie keinen Schatten werfen.',
      ],
      z: [['Fläche im Zaun', '3,5 ha, 0,88 ha je MWp'], ['Von Modulen überdeckt', 'ca. 47 % (berechnet)'], ['Schafe', 'grob 4 Muttertiere je Hektar (Rechenbeispiel LfL)'], ['Bodenabstand des Zauns', 'mindestens 15 cm'], ['In Deutschland', 'knapp 40 GW auf rund 52.000 ha, 0,15 % der Landesfläche'], ['Davon auf Acker', 'rund 55 %']],
      q: ['zsw', 'uba', 'lfl', 'car'],
    },
  },
};

/* Schatten der Vorderreihe: w = Wetter aus kraftwerk-aachen.js. Maße wie im Modell: Schräge 4,576 m, 20° nach Süden, 7 m Reihenabstand.
   Je Tisch liegen vier Modulhälften übereinander. Ist eine Hälfte ganz im Schatten, bekommt sie nur noch diffuses Licht. Alle Module eines Tisches
   liegen in Reihe: Entweder gibt das schwächste Modul den Strom vor, oder die Bypass-Dioden überbrücken die untere Modulreihe. Es zählt, was mehr bringt.
   Ergebnis: u und i = Anteil von Spannung und Strom des Strings, z = beschattete Höhe entlang der Schräge in m. Vereinfacht gilt das für alle Reihen; nur die vorderste von 26 steht in Wirklichkeit frei. */
export function pvSchatten(w) {
  const frei = { u: 1, i: 1, z: 0 }, b = 20 * Math.PI / 180, SL = 4.576, ab = 7, { hoehe: h, azimut: a } = w.sonne;
  if (w.dni === undefined || h <= 0.01 || w.gti < 8) return frei;
  const cosT = Math.sin(h) * Math.cos(b) + Math.cos(h) * Math.sin(b) * Math.cos(a), B = Math.min(w.gti, w.dni * Math.max(0, cosT)), D = w.gti - B;
  if (Math.cos(a) <= 0) return frei; // Sonne im Norden: kein Schatten von der südlichen Reihe
  const tp = Math.tan(h) / Math.cos(a), z = Math.min(SL, Math.max(0, (SL * Math.sin(b) - (ab - SL * Math.cos(b)) * tp) / (Math.sin(b) + Math.cos(b) * tp)));
  if (z <= 0) return frei;
  const hell = [0.012, 1.151, 2.31, 3.449].map((y) => 1 - Math.min(1, Math.max(0, (z - y) / 0.091))); // unterste Zellreihe jeder Modulhälfte entscheidet
  const unten = D + B * (hell[0] + hell[1]) / 2, oben = D + B * (hell[2] + hell[3]) / 2, alle = Math.min(unten, oben), halb = oben / 2;
  return alle >= halb ? { u: 1, i: alle / w.gti, z } : { u: 0.5, i: oben / w.gti, z };
}

/* Vereinfachtes Betriebsmodell. G = Einstrahlung auf die Module in W/m², Ta = Lufttemperatur in °C, s = Schatten (siehe oben).
   Zelltemperatur über NOCT, Temperaturkoeffizienten für Leistung (−0,29 %/K), Leerlaufspannung (−0,25 %/K) und Strom (+0,045 %/K) aus dem Datenblatt;
   Gegenprobe mit den NOCT-Werten des Datenblatts (800 W/m², 45 °C): 437 statt 436 W, 39,8 statt 39,9 V, 11,0 statt 10,9 A.
   3 % Verluste bis zum Wechselrichter (Kabel, Schmutz, Streuung), Wechselrichter 98,8 %, Begrenzung auf 10 × 300 kW Nennleistung.
   Ohne Gewinn der Modulrückseite. Modell, keine Ertragsrechnung. */
const V0 = 42.59, I0 = 13.62, VL = 51.47, IK = 14.37, NS = 26, STR = MODULE / NS;
export function pvBetrieb(G, Ta = 20, s = null) {
  const { u, i } = s || { u: 1, i: 1 }, Tc = Ta + (45 - 20) / 800 * G, d = Tc - 25, fT = 1 - 0.0029 * d, fI = 1 + 0.00045 * d, max = WR * 300 / 0.988;
  const an = G * i >= 15, mpp = an ? KWP * G / 1000 * fT * 0.97 * u * i : 0, clip = mpp > max, dc = Math.min(mpp, max), ac = dc * 0.988;
  let U = G < 8 ? 0 : NS * VL * (1 - 0.0025 * d), I = 0; // ohne Betrieb liegt nur die Leerlaufspannung an
  if (an) {
    const Vm = V0 * fT / fI; U = Vm; I = I0 * fI * G / 1000 * i;
    if (clip) { // Der Wechselrichter weicht zu höherer Spannung aus, bis die Module nur noch so viel liefern, wie er abgeben kann
      const Vo = VL * (1 - 0.0025 * d), Is = IK * fI * G / 1000 * i, c2 = (Vm / Vo - 1) / Math.log(1 - I / Is), c1 = (1 - I / Is) * Math.exp(-Vm / (c2 * Vo)), P = Vm * I * max / mpp;
      const strom = (v) => Is * (1 - c1 * (Math.exp(v / (c2 * Vo)) - 1)); let a = Vm, b = Vo;
      for (let k = 0; k < 40; k++) { const m = (a + b) / 2; if (m * strom(m) > P) a = m; else b = m; } U = a; I = P / a;
    }
    U *= NS * u;
  }
  return { G, Tc, dc, ac, clip, eta: an ? 22.45 * fT * u * i * dc / mpp : 0, U, I, hh: ac / 0.4,
    st: G < 8 ? 'Dunkel, die Wechselrichter schlafen' : !an ? 'Zu wenig Licht, es liegt Spannung an, aber es fließt kein Strom' : clip ? 'Wechselrichter begrenzen: höhere Spannung, weniger Strom (Clipping)'
      : u * i < 0.97 ? 'Tiefe Sonne: Die Reihen werfen Schatten aufeinander' : G < 250 ? 'Trübes Licht, weniger Strom bei fast gleicher Spannung' : 'Wechselrichter folgen dem besten Punkt (MPP-Tracking)' };
}
