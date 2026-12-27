/**
 * The history of the buildings, for the first page of the window of the I key and for the card on phones (src/ui/history.js).
 * It is loaded when first asked for and is not listed in index.html.
 *
 * Keyed by the id of the record in data/city/. `facts` are the paragraphs, `today` says what is left, `stands` is there
 * when some of the old building can still be seen, if only a ruin, `read` is an article on Wikipedia.
 * `like` stands where nothing is known of the one building, and says what the page shows instead: others of its kind. The keys `kind-...`
 * are such pages, for the ordinary houses and shops of world/blocks.js.
 * A string points to the record that tells of the same thing. `photos` lie in data/photos/; the first one is shown on top.
 * They come from Wikimedia Commons, scaled down. Each has its author, its licence and its page there, and stays under that licence.
 * Check it with: node tools/history_check.js
 */
Rome.history = {
  "lm-0001": {
    facts: [
      "A lake lay here first. Nero had it dug for the park of his Golden House, and Vespasian drained it and gave the place back to the people as an arena. He probably paid for it with the booty of the Jewish war.",
      "Titus opened it in AD 80 with games that lasted a hundred days. Cassius Dio writes that some 9,000 animals were killed in them.",
      "Seats were free. The arches at street level were numbered, so that people could find their way in, and some of the Roman numerals can still be read. A crowd of perhaps 50,000 could be out again in minutes.",
      "In AD 217, a few years after the day of this game, lightning set the wooden upper floors on fire, and for years the games were held in the Stadium of Domitian instead. The name Colosseum is medieval. It probably comes from the colossal statue that stood beside it.",
    ],
    today: "A little less than half of the outer wall stands to its full height. The rest fell in earthquakes, most of it probably in 1349, and the stone went into palaces and churches. The wooden floor is gone, so one looks down into the cellars where the animals and the lifts were.",
    stands: true,
    photos: [
      { file: "colosseum.jpg", shows: "The Colosseum from the west. The high part is the old outer wall, the lower part the inner one.", by: "FeaturedPics", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Colosseo_2020.jpg", size: [1100, 771] },
      { file: "colosseum-inside.jpg", shows: "The arena without its floor, and the walls of the cellars under it.", by: "Jean-Pol GRANDMONT", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:0_Colosseum_-_Rome_111001_(2).JPG", size: [900, 600] },
      { file: "colosseum-entrance.jpg", shows: "Entrance 52, with its number LII still over the arch.", by: "WarpFlyght", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Colosseum-Entrance_LII.jpg", size: [900, 675] },
    ],
    read: "Colosseum",
  },
  "lm-0002": "lm-0001",
  "lm-0003": {
    facts: [
      "On 17 December the feast of Saturn began at this temple. For some days masters waited on their slaves at table, people gave each other candles and small figures, and everyone wished the others \"Io Saturnalia\".",
      "The feet of the god's statue were bound with woollen bands all year. They were untied only for his feast.",
      "The gold and silver of the state lay in the high base. In 49 BC Caesar needed money for his war against Pompey. A tribune stood in his way at the door, so he threatened to kill him, had the locks broken and took the treasure.",
    ],
    today: "Eight columns of the porch still carry their beam. They belong to a rebuilding after a fire late in the fourth century, so they are younger than the temple in this game. The builders used up old pieces, and the columns do not all match. The inscription says that the Senate and People of Rome restored what fire had consumed.",
    stands: true,
    photos: [
      { file: "temple-of-saturn.jpg", shows: "The eight columns of the porch, with the Forum behind them.", by: "Marcok - it.wikipedia.org", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Foro_romano_tempio_Saturno_09feb08_01.jpg", size: [1100, 825] },
    ],
    read: "Temple of Saturn",
  },
  "lm-0004": {
    facts: [
      "The arch is seven years old on the day of this game, and its text names Severus and both his sons, Caracalla and Geta. At the end of 211 Caracalla had his brother killed. Geta's name was taken out of the fourth line and other titles put in its place, but the holes that held the first bronze letters give it away to this day.",
      "The four big panels tell of the war against the Parthians, city by city. They probably follow the paintings that Severus sent home to show the Senate and People what he had done.",
      "In the Middle Ages the arch was part of a fortress, with a tower on top. A document of the twelfth century gives one half of it to a church and the other half to a private owner.",
    ],
    today: "The arch stands almost whole. The bronze chariot on top is gone, and the reliefs are badly worn. For centuries the ground lay so high that only the upper part looked out, as old paintings show.",
    stands: true,
    photos: [
      { file: "arch-of-severus.jpg", shows: "The side towards the Forum.", by: "A. Hunter Wright", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Arch_of_Septimius_Severus_East.jpg", size: [1100, 825] },
    ],
    read: "Arch of Septimius Severus",
  },
  "lm-0005": {
    facts: [
      "Caesar began this Senate house and never saw it finished. He was stabbed while the senators met in Pompey's hall instead. Augustus opened the new one in 29 BC and set up a golden statue of Victory in it, where each senator burned a little incense before he sat down.",
      "That altar later caused one of the last great quarrels between pagans and Christians. Christian emperors had it taken away, and in 384 the senator Symmachus asked for it back in vain.",
      "On each side three low steps ran the length of the hall. The senators sat there on chairs, about 300 of them if all were to have a seat.",
    ],
    today: "What stands is the rebuilding by Diocletian after a fire in 283, on the same plan. It survived because it became a church in the seventh century. The church was taken out again in the 1930s. The bronze doors have hung in the Lateran basilica since the seventeenth century, and those here are copies.",
    stands: true,
    photos: [
      { file: "curia.jpg", shows: "The Senate house today. Its front was once covered with marble and stucco.", by: "Jensens", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:Curia_Iulia_front.jpg", size: [1014, 900] },
      { file: "curia-inside.jpg", shows: "The hall, with the marble floor of the late Roman building.", by: "Dneale52", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:Inside_Restored_Senate_House(Curia)_FORUM_11Mar2006.JPG", size: [900, 675] },
      { file: "curia-doors.jpg", shows: "The old bronze doors, now in the Lateran basilica.", by: "antmoose", licence: "CC BY 2.0", source: "https://commons.wikimedia.org/wiki/File:Ancient_Roman_Senate_Bronze_doors.jpg", size: [675, 900] },
    ],
    read: "Curia Julia",
  },
  "lm-0006": {
    facts: [
      "Pliny the Elder counted it among the most beautiful buildings that the world had ever seen, next to the Forum of Augustus and the Temple of Peace.",
      "It was also paid for with a bribe. While Caesar was still in Gaul he sent the consul Aemilius Paullus 1,500 talents, and Paullus kept quiet in the Senate and spent the money on this hall.",
      "A marble frieze inside told the oldest stories of Rome: the building of the walls, the rape of the Sabine women, and Tarpeia, who opened the fortress to the enemy and was crushed under their shields.",
    ],
    today: "Only the floor, stumps of columns and the back walls of the shops are left. In the marble floor are green spots, said to be bronze coins that melted when the hall burned, perhaps during the sack of Rome in 410.",
    stands: true,
    photos: [
      { file: "basilica-aemilia.jpg", shows: "The hall today, looking towards the Senate house.", by: "Jordiferrer", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:2016_Basilica_Aemilia_(Rome)_01.jpg", size: [1100, 825] },
      { file: "basilica-aemilia-tarpeia.jpg", shows: "Tarpeia under the shields, from the frieze of the basilica.", by: "Marie-Lan Nguyen", licence: "CC BY 2.5", source: "https://commons.wikimedia.org/wiki/File:Frieze_Basilica_Aemilia_Massimo_n3.jpg", size: [900, 421] },
    ],
    read: "Basilica Aemilia",
  },
  "lm-0007": {
    facts: [
      "The court for inheritances sat here, with about 180 judges in four groups that worked side by side in the one hall. Pliny the Younger pleaded before them and tells of a crowd so thick that people leaned over the galleries to hear.",
      "One lawyer, Trachalus, had such a voice that the listeners of all four courts are said to have clapped for him at once.",
      "Caligula liked to stand on the roof and throw money down to the people in the Forum. He did it for several days.",
    ],
    today: "The floor, the steps and rows of pillar bases. Much of the brick was put there in the nineteenth century to show the plan. On the steps one can still find game boards that idlers scratched into the marble while they waited.",
    stands: true,
    photos: [
      { file: "basilica-julia.jpg", shows: "The basilica from the Capitoline hill, with the bases of its pillars.", by: "© José Luiz Bernardes Ribeiro", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Basilica_Julia_and_Santa_Maria_Antiqua_(seen_from_Tabularium)_-_Roman_Forum_-_Rome_2016.jpg", size: [1100, 713] },
    ],
    read: "Basilica Julia",
  },
  "lm-0008": {
    facts: [
      "The story goes that two young riders fought for Rome at Lake Regillus, about 496 BC. That same evening they watered their white horses at the spring beside this place and told the news of the victory. The people took them for the twin gods Castor and Pollux.",
      "Each year on 15 July up to 5,000 horsemen rode past here in their honour, with olive wreaths on their heads.",
      "Cicero tells how the governor Verres made money from its upkeep. He found nothing wrong with the building, so he had columns taken down and set up again because they were not perfectly upright.",
      "In the base were small shops. In the drain of one of them archaeologists found dozens of pulled teeth, so a dentist seems to have worked there.",
    ],
    today: "Three columns with a piece of the beam above them have stood here since antiquity, and they became the badge of the ruined Forum. The core of the high base is there as well.",
    stands: true,
    photos: [
      { file: "temple-of-castor.jpg", shows: "The three columns.", by: "Dcastor", licence: "CC0", source: "https://commons.wikimedia.org/wiki/File:Dioskurernas_tempel.jpg", size: [586, 900] },
      { file: "temple-of-castor-setting.jpg", shows: "The three columns at the right, over the walls behind the temple of Vesta.", by: "Wknight94", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Temple_of_Castor_and_Pollux_and_Temple_of_Vesta.jpg", size: [900, 675] },
    ],
    read: "Temple of Castor and Pollux",
  },
  "lm-0009": {
    facts: [
      "There was no statue of the goddess in this temple, only her fire. It was lit anew each year on 1 March. If it went out at any other time, the chief priest whipped the Vestal who had been on watch, and the fire had to be started again by rubbing wood.",
      "A closed room held things that nobody else might see. One was the Palladium, a small image of Minerva that was said to come from Troy. When the temple burned in AD 191, the Vestals carried it through the open street to the palace, and for the first time people saw it.",
      "In June the temple was open to women for a few days. They came barefoot and brought food.",
    ],
    today: "A slice of the round wall with a few columns, put together in about 1930 from old pieces and new stone. The new travertine is left plain, so one can tell which is which. The fire was put out for good at the end of the fourth century.",
    stands: true,
    photos: [
      { file: "temple-of-vesta.jpg", shows: "The piece that was built up again. The white, carved marble is old.", by: "Wknight94", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Temple_of_Vesta_(Rome).jpg", size: [770, 900] },
    ],
    read: "Temple of Vesta",
  },
  "lm-0010": {
    facts: [
      "In March 44 BC the body of Caesar was brought to the Forum. The crowd did not wait for the funeral. They piled up benches and tables from the courts, burned him here, and threw in clothes, weapons and jewels.",
      "That July, while his heir gave games in his memory, a comet stood in the sky for seven days. People said it was Caesar's soul on its way to the gods, and from then on his statues had a star over the head.",
      "He was the first man of Rome in historical times to be made a god by the state. Whoever fled into his temple was not to be dragged out. The niche with the altar was later walled up, perhaps to put an end to that.",
    ],
    today: "The core of the high base, and under a low roof the remains of the altar. People still lay flowers there, most of all on 15 March, the day he was killed.",
    stands: true,
    photos: [
      { file: "temple-of-caesar.jpg", shows: "The core of the temple from above. The low roof covers the altar.", by: "MM", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:RomaForoRomanoTempioDivoGiulio.JPG", size: [1100, 563] },
      { file: "temple-of-caesar-altar.jpg", shows: "What is left of the altar, with flowers from visitors.", by: "Castro Pretorio", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Altare_di_Giulio_Cesare.jpg", size: [900, 594] },
    ],
    read: "Temple of Caesar",
  },
  "lm-0011": {
    facts: [
      "Antoninus Pius lost his wife Faustina in the third year of his reign, and the Senate made her a goddess. Twenty years later he joined her in the temple. One can read this on the front: her line was there first, on the beam, and his was squeezed in above it on the frieze.",
      "In her name he set up a fund for poor girls, the Puellae Faustinianae.",
      "Each column is a single block of greenish marble from the Greek island of Euboea, 17 m tall.",
    ],
    today: "One of the best kept temples of the Forum, because the church of San Lorenzo in Miranda was built inside it. The church door hangs high over the steps. It was made in 1602, when the ground had risen that far. The slanting cuts near the top of the columns are said to come from ropes with which someone tried to pull them down.",
    stands: true,
    photos: [
      { file: "temple-of-antoninus.jpg", shows: "The temple with the church inside it.", by: "ThePhotografer", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Temple_of_Antoninus_and_Faustina_(Roma).jpg", size: [653, 900] },
    ],
    read: "Temple of Antoninus and Faustina",
  },
  "lm-0012": {
    facts: [
      "One relief in the passage shows the procession of AD 71 with the treasure of the Temple in Jerusalem. The seven-armed lampstand on it is the best picture of the real one that has come down to us. A scan in 2012 found traces of yellow paint on it.",
      "In the vault an eagle carries Titus up to heaven. So he was dead when the arch was finished, and it was his brother Domitian who completed it.",
      "For centuries the Jews of Rome are said to have refused to walk through it. When the state of Israel came into being they gathered here and went through the other way.",
    ],
    today: "The arch stands. In the Middle Ages it was part of a fortress of the Frangipane family. In 1821 the architect Valadier took it apart and built the missing sides again in travertine, so that the new parts can be told from the old marble.",
    stands: true,
    photos: [
      { file: "arch-of-titus.jpg", shows: "The arch. Its middle is old, its outer sides are of 1821.", by: "Jebulon", licence: "CC0", source: "https://commons.wikimedia.org/wiki/File:Arch_Titus,_Forum_Romanum,_Rome,_Italy.jpg", size: [970, 900] },
      { file: "arch-of-titus-relief.jpg", shows: "Soldiers carry the lampstand from Jerusalem.", by: "Paolo Villa", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:04_2022_Roma_(Arco_di_Trionfo_di_Tito-_Bassorilievi)_FO228685_bis_Photo_by_Paolo_Villa.jpg", size: [900, 592] },
    ],
    read: "Arch of Titus",
  },
  "lm-0013": {
    facts: [
      "Hadrian drew it himself. The great architect Apollodorus looked at the plan and remarked that the goddesses would hit their heads if they ever stood up. Cassius Dio says that Hadrian had him killed for it. Many historians doubt that.",
      "Two goddesses sat back to back, Roma towards the Forum and Venus towards the Colosseum. It was a play on words as well: ROMA read backwards is AMOR, love, and that was the realm of Venus.",
      "The huge bronze Colossus stood in the way of the building. Twenty-four elephants moved it, still upright.",
    ],
    today: "The two apses back to back and part of the floor. They were built under Maxentius after a fire in 307. Half of the ruin belongs to the convent of Santa Francesca Romana. About 630 a pope took the gilded bronze tiles for the roof of Saint Peter's.",
    stands: true,
    photos: [
      { file: "temple-of-venus-and-roma.jpg", shows: "The temple from the Colosseum, with the apse of Venus.", by: "daryl_mitchell from Saskatoon, Saskatchewan, Canada", licence: "CC BY-SA 2.0", source: "https://commons.wikimedia.org/wiki/File:Temple_of_Venus_and_Roma_(14819291950).jpg", size: [1100, 825] },
    ],
    read: "Temple of Venus and Roma",
  },
  "lm-0014": {
    facts: [
      "This is the fourth temple on the spot. The first burned in 83 BC, the second when the soldiers of Vitellius stormed the hill in AD 69, and the third in the great fire of 80. Domitian's gilding alone cost over 12,000 talents, says Plutarch.",
      "Legend tells that the first builders dug up a human head. Head is caput in Latin, and that was said to be why the hill was called the Capitol.",
      "On the first day of the year the new consuls came up and killed white oxen for Jupiter. A general who held a triumph ended it here and laid his laurel in the lap of the god.",
    ],
    today: "Part of the base, great walls of grey tufa from the sixth century BC. They can be seen indoors, in the Capitoline Museums. The Vandals carried off half of the gilded roof in 455.",
    stands: true,
    photos: [
      { file: "temple-of-jupiter.jpg", shows: "The wall of the base, now inside the Capitoline Museums.", by: "Joris", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:Temple_Jupiter_Optimus_Maximus2.JPG", size: [1100, 825] },
    ],
    read: "Temple of Jupiter Optimus Maximus",
  },
  "lm-0015": {
    facts: [
      "Our word palace comes from here. The hill was the Palatium, the emperor's house took its name, and later every ruler's house did.",
      "Domitian feared for his life. Suetonius tells that he had the colonnades where he walked lined with a stone so bright that he could see in it what went on behind his back. On 18 September 96 he was stabbed all the same, in his own bedroom.",
      "His architect was Rabirius. We know the name because the poet Martial praised him, which is rare luck for a Roman architect.",
    ],
    today: "Large ruins on the Palatine: a courtyard with a maze-like fountain, the floor of the dining hall, and the lower court of the private wing. Emperors lived here for some three hundred years.",
    stands: true,
    photos: [
      { file: "palace-hall.jpg", shows: "A hall of the private wing.", by: "Mister No", licence: "CC BY 3.0", source: "https://commons.wikimedia.org/wiki/File:Palatino_-_panoramio_(22).jpg", size: [1100, 825] },
      { file: "palace-court.jpg", shows: "The court with the eight-sided fountain, laid out like a maze.", by: "Cassius Ahenobarbus", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Domus-flavia-2.jpg", size: [900, 675] },
      { file: "palace-fountain.jpg", shows: "One of the oval fountains beside the dining hall, which the guests saw through the windows.", by: "Cassius Ahenobarbus", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Domus-flavia-3.jpg", size: [900, 675] },
    ],
    read: "Palace of Domitian",
  },
  "lm-0016": {
    facts: [
      "It has the shape of a racecourse, but nobody is sure what it was for. Most think of a garden in which the emperor could walk or ride out of sight, and see private shows from the big box in the long side.",
      "A small oval arena was built into its south end long after the time of this game, perhaps for the Gothic king Theodoric.",
    ],
    today: "The sunken court, about 160 m long, with stumps of the colonnade and the ruin of the imperial box.",
    stands: true,
    photos: [
      { file: "palatine-stadium.jpg", shows: "The garden from its north end, with the oval wall at the far side.", by: "Karelj", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:Palatine_Stadium_Domitianus_2011_2.jpg", size: [1100, 744] },
    ],
    read: "Palace of Domitian",
  },
  "lm-0017": {
    facts: [
      "Lightning struck a piece of land that young Octavian had bought for his house. The priests said that the god wanted it for himself, so he gave it to Apollo and lived next door.",
      "Between the columns round the temple stood the fifty daughters of Danaus, who killed their husbands on the wedding night. Ovid calls it a good place to meet girls.",
      "On 3 June 17 BC, at the games for a new age, 27 boys and 27 girls sang a hymn here that Horace had written for the day. We still have the words.",
      "The Sibylline Books, which the state read in times of trouble, lay in golden cases under the statue of the god.",
    ],
    today: "The rough core of the base, and pieces of columns and capitals beside it. Painted clay plaques and some black marble figures from the colonnade are in the museum on the hill.",
    stands: true,
    photos: [
      { file: "temple-of-apollo-palatine.jpg", shows: "The concrete core of the temple's base.", by: "Mark Landon / Wikimedia Commons", licence: "CC BY 4.0", source: "https://commons.wikimedia.org/wiki/File:Rome,_Temple_of_Apollo_Palatinus_podium_(1994).jpg", size: [1100, 698] },
      { file: "temple-of-apollo-plaque.jpg", shows: "A painted clay plaque from the site: Apollo and Hercules fight over the tripod of Delphi.", by: "Sailko", licence: "CC BY 3.0", source: "https://commons.wikimedia.org/wiki/File:Antefisse_e_lastre_di_et%C3%A0_augustea,_dall%27are_adel_tempio_di_apollo,_contesa_di_apollo_ed_ercole_per_il_tripode_delfico_01.jpg", size: [770, 900] },
    ],
    read: "Temple of Apollo Palatinus",
  },
  "lm-0018": {
    facts: [
      "In 204 BC, when Hannibal was still in Italy, the Sibylline Books told the Romans to fetch the Great Mother from Asia. She came as a black stone, perhaps a meteorite. The ship ran aground in the Tiber, and legend says that the noble lady Claudia Quinta pulled it free by herself, to prove that she was chaste.",
      "Her priests were eunuchs in yellow robes, who danced to drums and cymbals. For a long time no Roman citizen was allowed to join them.",
      "At her games in April plays were given on the steps in front of the temple. Several comedies by Terence were first seen here.",
    ],
    today: "A big lump of the concrete base with holm oaks on it, close to the huts of Romulus.",
    stands: true,
    photos: [
      { file: "magna-mater-head.jpg", shows: "A painted clay head of Juno from a building that stood here long before the temple.", by: "Sailko", licence: "CC BY 3.0", source: "https://commons.wikimedia.org/wiki/File:Frammenti_di_antefisse_con_testa_di_iuno_sopita,_500-480_ac_ca,_dal_tempio_della_magna_mate,_02.jpg", size: [950, 900] },
    ],
    read: "Temple of Cybele (Palatine)",
  },
  "lm-0019": {
    facts: [
      "The front had nothing behind it. It was there to be looked at, with fountains and three floors of columns, by those who came up the Via Appia. A later and not very reliable life of Severus says that he wanted to impress his fellow Africans.",
      "Nobody is quite sure of the name. It may mean the seven planets, whose gods give their names to the days of the week.",
      "In the Middle Ages it was a fortress. In 1241 the cardinals were locked in it until they had chosen a pope. It took them two months in the summer heat, and the man they chose died a fortnight later.",
    ],
    today: "Nothing stands. The last corner, three floors high, was taken down in 1588 and 1589 for Pope Sixtus V, who used the stone in his own buildings. The print shows that corner a few years before. The foundations were found again in the 1980s.",
    photos: [
      { file: "septizodium-1582.jpg", shows: "The last corner of the Septizodium in a print of 1582, before it was pulled down.", by: "Ambrogio Brambilla / Claude Duchet", licence: "CC0", source: "https://commons.wikimedia.org/wiki/File:Speculum_Romanae_Magnificentiae-_The_Septizodium_MET_DP870380.jpg", size: [627, 900] },
    ],
    read: "Septizodium",
  },
  "lm-0020": {
    facts: [
      "Nero's Golden House lay under the site. Its rooms were filled up with earth to carry the baths, and that saved their paintings. Around 1480 young artists let themselves down through holes in the ceilings to see them. They took the rooms for caves, grotte, and so we call that style grotesque.",
      "The baths opened on 22 June 109, and two days later a new aqueduct, the Aqua Traiana. A list of emperors from the fourth century adds that under Trajan women bathed here too.",
      "In 1998 a wall painting of a whole city seen from above came to light in the rooms beneath.",
    ],
    today: "Several great half-round halls of brick stand in the park on the Oppian hill.",
    stands: true,
    photos: [
      { file: "baths-of-trajan.jpg", shows: "The south-west hall, which may have been a library.", by: "Rabax63", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Trajansthermen.jpg", size: [1100, 733] },
      { file: "baths-of-trajan-hall.jpg", shows: "The hall on the east side, with traces of the coffers in its half dome.", by: "Sailko", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Terme_di_traiano_09.JPG", size: [900, 675] },
    ],
    read: "Baths of Trajan",
  },
  "lm-0021": {
    facts: [
      "Titus opened these baths together with the Colosseum, and Martial says that they were built in a hurry. They may have been the private baths of Nero's Golden House, made over for the public.",
      "Titus came to bathe here himself and let the people in at the same time, writes Suetonius.",
    ],
    today: "Next to nothing: the brick cores of a few half columns, across the street from the Colosseum. In the sixteenth century Palladio could still draw the plan.",
    stands: true,
    read: "Baths of Titus",
  },
  "lm-0022": {
    facts: [
      "A spur of the hill had to be dug away for this forum. The column is as high as the ground that was removed, says the text on its base. The war booty from Dacia paid for it all.",
      "The band of pictures on the column is some 200 m long, with more than 2,600 figures. Trajan himself appears nearly sixty times. A winding stair of 185 steps leads up inside.",
      "A golden urn with his ashes stood in the base. Burials were forbidden inside the sacred border of the city, and he is the only emperor known to lie within it.",
      "In 357 the emperor Constantius II saw the square and said that he could at most copy Trajan's bronze horse. A Persian prince in his train answered: first build such a stable, if you can.",
    ],
    today: "The column stands whole. In 1587 Saint Peter took the place of Trajan on top. Rows of broken granite columns mark the Basilica Ulpia, and much of the square still lies under the street.",
    stands: true,
    photos: [
      { file: "forum-of-trajan.jpg", shows: "The columns of the Basilica Ulpia and Trajan's Column.", by: "Bgabel at wikivoyage shared", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:IT-Rom-kaiserforen.jpg", size: [1100, 731] },
      { file: "trajans-column.jpg", shows: "Trajan's Column, with Saint Peter on top.", by: "Livioandronico2013", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Trajan%27s_Column_HD.jpg", size: [386, 900] },
    ],
    read: "Trajan's Forum",
  },
  "lm-0023": {
    facts: [
      "Augustus promised a temple to Mars the Avenger in 42 BC, before the battle against the murderers of Caesar. He opened it forty years later and joked about how slow the architect was.",
      "The back corner of the square is crooked. Suetonius says that Augustus made it smaller than planned because he did not dare to force the owners of the houses behind to sell.",
      "In the temple stood the standards that the Parthians had taken from Crassus, and Caesar's sword. Boys came here to put on the toga of a grown man for the first time.",
      "In the colonnades stood the great men of Rome in marble, from Aeneas and Romulus on, each with a short account of his deeds.",
    ],
    today: "Three tall columns of the temple, its steps, and the wall behind, 33 m high. That wall kept the fires and the noise of the Subura out, and it still does its work.",
    stands: true,
    photos: [
      { file: "forum-of-augustus.jpg", shows: "The steps and three columns of the temple of Mars, and the great wall.", by: "NikonZ7II", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Tempio_di_Marte_Ultore_(Roma)_-_Laterale.jpg", size: [1100, 771] },
    ],
    read: "Forum of Augustus",
  },
  "lm-0024": {
    facts: [
      "The land alone cost over a hundred million sesterces, says Suetonius, since rows of private houses had to be bought up first.",
      "Caesar claimed to descend from Venus and built her this temple. Beside the goddess he put a golden statue of Cleopatra. Ancient writers still saw it there two hundred years later.",
      "One day the senators came to him here with a list of new honours, and he stayed in his seat. Many never forgave him that.",
      "In front of the temple stood a statue of his horse. It was said to have front feet split like a man's, and to let nobody else ride it.",
    ],
    today: "Three columns of the temple, set up again in the 1930s from pieces of Trajan's rebuilding, and the row of shops along the side.",
    stands: true,
    photos: [
      { file: "forum-of-caesar.jpg", shows: "The three columns of the temple and the long side of the forum.", by: "Wolfgang Moroder", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Foro_di_Cesare_a_Roma.jpg", size: [1100, 468] },
    ],
    read: "Forum of Caesar",
  },
  "lm-0025": {
    facts: [
      "Vespasian built it with the spoils of a war. The golden lampstand from the Temple in Jerusalem was kept here, and works of art that Nero had gathered for himself were now for everyone to see.",
      "In 192 it burned. The doctor Galen lost books and medicines in the storehouses near by, and wrote about how a wise man bears such a thing.",
      "In the time of this game Severus had a plan of the whole city cut in marble and put up on a wall here, 18 m wide and 13 m high, on 150 slabs. A tenth of it or so has been found, in more than a thousand pieces. Much of what you see in this game goes back to it.",
    ],
    today: "Part of the court has been dug out beside the Forum. The wall that carried the marble plan still stands beside the church of Santi Cosma e Damiano. One can see the holes for the clamps.",
    stands: true,
    photos: [
      { file: "temple-of-peace.jpg", shows: "The excavated corner of the temple's court.", by: "Chabe01", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Forum_Paix_-_Rome_(IT62)_-_2021-08-25_-_1.jpg", size: [1100, 825] },
    ],
    read: "Temple of Peace, Rome",
  },
  "lm-0026": {
    facts: [
      "Agrippina began it for her husband Claudius, whom she was said to have poisoned with mushrooms. Her son Nero had her killed too, and turned the terrace into a giant fountain to look at from his Golden House. Vespasian finished the temple.",
      "Not everyone was impressed by the new god. Seneca wrote a mocking piece in which Claudius limps up to heaven and is thrown out.",
    ],
    today: "Great arches of rough travertine under the bell tower of Santi Giovanni e Paolo, and the niches of the fountain wall along Via Claudia. Of the temple itself nothing is left.",
    stands: true,
    photos: [
      { file: "temple-of-claudius.jpg", shows: "Blocks of the terrace in the foot of the bell tower of Santi Giovanni e Paolo.", by: "Lalupa", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:Celio_-_tempio_del_divo_Claudio_-_resti_ai_santi_Giovanni_e_Paolo_1774.JPG", size: [1100, 825] },
      { file: "temple-of-claudius-wall.jpg", shows: "The wall of Nero's fountain on Via Claudia.", by: "Lalupa", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Celio_-_via_Claudia_t_divo_claudio_sostruzioni_1040173.JPG", size: [900, 675] },
    ],
    read: "Temple of Claudius",
  },
  "lm-0027": {
    facts: [
      "The front names Marcus Agrippa, who built the first Pantheon. Hadrian put up this one and left the old name on it, and for a long time that misled everybody about its age.",
      "The dome is 43.3 m wide and just as high above the floor, so a ball of that size would fit inside. It is still the largest dome of concrete without steel in the world. The builders mixed light volcanic stone into the upper part to keep the weight down.",
      "Rain falls through the round opening, almost 9 m across, and runs off through small holes in the floor.",
      "Each of the grey and red granite columns of the porch came from Egypt in one piece, 12 m long and about 60 tons in weight.",
      "In the 1620s Pope Urban VIII, a Barberini, had the bronze beams of the porch melted down. The Romans said: what the barbarians did not do, the Barberini did.",
    ],
    today: "The best kept building of ancient Rome, because it became a church in 609. The painter Raphael is buried in it. Mass is still held here.",
    stands: true,
    photos: [
      { file: "pantheon.jpg", shows: "The Pantheon today.", by: "NikonZ7II", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Pantheon_(Rome)_-_Right_side_and_front.jpg", size: [1100, 886] },
      { file: "pantheon-dome.jpg", shows: "The dome from below. The opening is the only light.", by: "Livioandronico2013", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Pantheon_(Rome)_-_Dome_interior.jpg", size: [900, 685] },
    ],
    read: "Pantheon, Rome",
  },
  "lm-0028": {
    facts: [
      "The emperors from Hadrian to Caracalla lie here. Severus himself will be brought to this tomb soon after the day of this game: he died in York in February 211, and his ashes came home in an urn.",
      "In 537 the Goths attacked it, and the defenders broke up the marble statues and threw them down on their heads.",
      "The name Castel Sant'Angelo goes back to a plague in 590. Pope Gregory is said to have seen the archangel Michael over the tomb, putting his sword away.",
      "It served as fortress, prison, treasury and refuge of the popes. The goldsmith Benvenuto Cellini escaped from it in 1538 on a rope of sheets and broke his leg.",
    ],
    today: "The round core of the tomb, with the ramp that winds up inside it to the burial room. All above it is castle. It is a museum now.",
    stands: true,
    photos: [
      { file: "hadrians-mausoleum.jpg", shows: "The tomb from the south-east. The drum is Hadrian's, what stands on it was built by the popes.", by: "Julian Lupyan", licence: "CC0", source: "https://commons.wikimedia.org/wiki/File:Castel_Sant%27Angelo_from_Southeast,_Rome,_Italy.jpg", size: [1100, 809] },
    ],
    read: "Castel Sant'Angelo",
  },
  "lm-0029": {
    facts: [
      "In March 193 the guards killed the emperor Pertinax and then sold the throne from the wall of this camp. Two men outbid each other, and Didius Julianus won with 25,000 sesterces for each soldier. He ruled for nine weeks. Septimius Severus marched on Rome, dismissed the guards and filled the camp with his own men.",
      "In 41 Claudius was brought here after Caligula had been murdered. The story goes that a guard had found him behind a curtain. He became emperor within a day and paid every man for it.",
      "Constantine put an end to the guard in 312 and pulled down the camp wall on the city side.",
    ],
    today: "The outer walls on three sides, because they were built into the later city wall. The quarter is still called Castro Pretorio, and soldiers are still housed there.",
    stands: true,
    photos: [
      { file: "castra-praetoria.jpg", shows: "The camp wall, with the outline of a walled-up gate.", by: "Gustavo La Pizza", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Porta_Praetoria_29_09_2019.jpg", size: [1100, 825] },
    ],
    read: "Castra Praetoria",
  },
  "lm-0030": {
    facts: [
      "At least 150,000 people could watch, more than in any stadium of today. Men and women sat together here, unlike in the theatre, and Ovid gives advice on how to use that.",
      "Seven rounds made a race. Bronze dolphins and wooden eggs on the middle island were turned or taken down to count them.",
      "The driver Diocles won 1,462 of 4,257 races in the second century and made nearly 36 million sesterces. He gave it up at forty-two, alive.",
      "The great fire of 64 broke out in the shops along its side. The last races were held in 549, under a Gothic king.",
    ],
    today: "A long green valley, used for walks and concerts, with the brick vaults of the round end at the east. The obelisk that Augustus put on the middle island now stands in Piazza del Popolo.",
    stands: true,
    photos: [
      { file: "circus-maximus.jpg", shows: "The course today. The ruins at the left belong to the palace.", by: "Pieter van Eekeren", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Circus_Maximus_today.jpg", size: [1100, 535] },
      { file: "circus-maximus-vaults.jpg", shows: "Vaults under the seats at the east end.", by: "Mbattista22", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:CircusMaximusNorthEast2019.jpg", size: [675, 900] },
      { file: "circus-maximus-obelisk.jpg", shows: "The obelisk of Ramses II from the middle island, now in Piazza del Popolo.", by: "Maus-Trauden", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:Obelisk-popolo.jpg", size: [601, 900] },
    ],
    read: "Circus Maximus",
  },
  "lm-0031": {
    facts: [
      "It is named after Marcellus, the nephew whom Augustus had chosen as his heir. He died at nineteen.",
      "At the opening the emperor's chair came apart, and Augustus fell flat on his back. Among the shows was a tame tiger, the first ever seen in Rome.",
      "Arches between half columns, plain Doric below and Ionic above: the builders of the Colosseum took over this pattern.",
    ],
    today: "A large part of the curved front. It was turned into a fortress and then, in the sixteenth century, into a palace. There are flats in the upper floors to this day.",
    stands: true,
    photos: [
      { file: "theatre-of-marcellus.jpg", shows: "The front, with flats on top. The three columns at the right are of the temple of Apollo.", by: "Fiat 500e", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Teatro_di_Marcello_intero.jpg", size: [1100, 743] },
    ],
    read: "Theatre of Marcellus",
  },
  "lm-0032": {
    facts: [
      "A theatre of stone was thought bad for morals, and an earlier one had been pulled down. Pompey put a temple of Venus on top of his and called the seats its steps.",
      "At the opening in 55 BC there were lions and elephants to be hunted in the circus. The elephants cried so pitifully that the crowd stood up and cursed Pompey.",
      "On 15 March 44 BC the Senate met in a hall at the far end of the garden. Caesar was stabbed there twenty-three times and fell at the foot of Pompey's statue. Augustus later had the hall walled up.",
    ],
    today: "The houses of Via di Grotta Pinta stand on the seats and still follow their curve. Vaults of the theatre are used as cellars and dining rooms. A piece of the hall where Caesar died can be seen behind the temples of Largo Argentina.",
    stands: true,
    photos: [
      { file: "theatre-of-pompey.jpg", shows: "The houses of Via di Grotta Pinta keep the curve of the seats.", by: "Lalupa", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Parione_-_via_di_Grottapinta_e_largo_del_Pallaro_case_sul_teatro_di_Pompeo_1010680.JPG", size: [1100, 825] },
      { file: "theatre-of-pompey-vault.jpg", shows: "A vault of the theatre, now a restaurant.", by: "Andy Montgomery from Birmingham, AL", licence: "CC BY-SA 2.0", source: "https://commons.wikimedia.org/wiki/File:To_eat_where_Caesar_died_-_Da_Pancrazio_near_the_Campo_de_Fiori_(43507267111).jpg", size: [675, 900] },
    ],
    read: "Theatre of Pompey",
  },
  "lm-0033": {
    facts: [
      "Augustus began his tomb when he was in his early thirties. The first to be laid in it was his nephew Marcellus in 23 BC. His own daughter Julia was shut out, by his will.",
      "Beside the door stood two bronze pillars with the account of his deeds that he wrote himself. They are lost, but a copy survives on a temple in Ankara.",
      "Later the ruin was a castle, a garden, a bullring and at last a concert hall for 3,500 people. The hall was closed in 1936 and torn down, since Mussolini wanted to see the emperor's tomb again.",
    ],
    today: "The rings of the lower wall, without the mound. After a long restoration it opened to visitors in 2021, with breaks since. The two obelisks from the entrance now stand on the Quirinal and behind Santa Maria Maggiore.",
    stands: true,
    photos: [
      { file: "mausoleum-of-augustus.jpg", shows: "The entrance after the restoration of 2019.", by: "MumblerJamie", licence: "CC BY-SA 2.0", source: "https://commons.wikimedia.org/wiki/File:Photographs_of_the_Mausoleum_of_Augustus_24_(cropped).jpg", size: [1100, 620] },
    ],
    read: "Mausoleum of Augustus",
  },
  "lm-0034": {
    facts: [
      "The Senate voted the altar on 4 July 13 BC, when Augustus came home from Spain and Gaul. It was dedicated on 30 January 9 BC, the birthday of his wife Livia.",
      "The emperor's family walks along the side, with wives and small children who tug at the grown-ups' clothes. Nothing like that had been seen on a monument of the Roman state before.",
      "It was painted in strong colours. The marble looked white only after the paint had gone.",
      "Pieces turned up from 1568 on, deep under a palace. In 1937 the last ones were dug out of the wet ground by freezing it first.",
    ],
    today: "Almost the whole altar, put together in 1938 a few hundred metres from its old place. Since 2006 it has had a museum of its own beside the Mausoleum of Augustus.",
    stands: true,
    photos: [
      { file: "ara-pacis.jpg", shows: "The altar in its museum.", by: "Rabax63", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Ara_Pacis_(SW).jpg", size: [1100, 700] },
    ],
    read: "Ara Pacis",
  },
  "lm-0035": {
    facts: [
      "In the time of this game a freedman named Adrastus looks after the column. In 193 he asked Severus for leave to build himself a small house beside it, and the letters that allowed it, cut in stone, have been found.",
      "One scene shows a miracle. A Roman army was surrounded and dying of thirst when a storm broke. On the column the rain is a huge winged man with water running from his arms.",
      "The pictures are cut deeper than those on Trajan's Column, and the war looks harsher: burning huts, prisoners led to be killed, women dragged away.",
    ],
    today: "The column still stands in Piazza Colonna, which is named after it. In 1589 Saint Paul was put on top. The text on the base was cut then, and it names the wrong emperor.",
    stands: true,
    photos: [
      { file: "column-of-marcus.jpg", shows: "The column in Piazza Colonna.", by: "WikiRomaWiki", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Colonna_di_Marco_aurelio_-_Frontale.jpg", size: [399, 900] },
      { file: "column-of-marcus-detail.jpg", shows: "Scenes of the war. The slits let light into the stair inside.", by: "Adrian Pingstone (Arpingstone)", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:Detail.from.column.of.marcus.aurelius.arp.jpg", size: [900, 830] },
    ],
    read: "Column of Marcus Aurelius",
  },
  "lm-0036": {
    facts: [
      "Domitian loved Greek sport and founded games on the Greek model in 86. Running, boxing and the discus were not bloody enough for many Romans, and some thought naked athletes a scandal.",
      "After the fire in the Colosseum in 217, gladiators fought here for some years.",
      "Its arcades had a bad name. Legend says that Saint Agnes was put on show in a brothel here, and her church stands on the spot.",
    ],
    today: "Piazza Navona is the stadium. The houses stand on its seats and the square has kept the shape of the track, round at one end. The name comes from in agone, at the games. Some arches can be seen below the street at the north end.",
    stands: true,
    photos: [
      { file: "stadium-of-domitian.jpg", shows: "An entrance arch of the stadium under the houses north of Piazza Navona.", by: "Lalupa", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:Piazza_navona_-_stadio_di_Domiziano_2152-7st.JPG", size: [986, 900] },
      { file: "piazza-navona.jpg", shows: "Piazza Navona, which kept the shape of the track.", by: "NikonZ7II", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Piazza_Navona_(Rome)_at_night.jpg", size: [900, 637] },
    ],
    read: "Stadium of Domitian",
  },
  "lm-0037": {
    facts: [
      "The round one is the oldest marble building that still stands in Rome, from the late second century BC. It was perhaps the gift of an oil merchant, Marcus Octavius Herrenus, who had beaten off pirates and thanked Hercules for it.",
      "The other belongs to Portunus, the god of harbours, doors and keys. It stood by the river port, and people are said to have warmed their keys at a fire on his feast in August.",
      "For centuries they went by wrong names. The round temple was taken for that of Vesta, since hers was round too, and the other for that of Manly Fortune.",
    ],
    today: "Both stand almost whole, because both were churches in the Middle Ages. The round one has lost the beam above its columns, and its roof is modern.",
    stands: true,
    photos: [
      { file: "temple-of-hercules.jpg", shows: "The round temple of Hercules.", by: "ChromosomeGun", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Temple_of_Hercules_Victor_Rome_April_2019.jpg", size: [1100, 733] },
      { file: "temple-of-portunus.jpg", shows: "The temple of Portunus.", by: "Falk2", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:L06_709e_Tempel_des_Portunus.jpg", size: [900, 610] },
    ],
    read: "Temple of Hercules Victor",
  },
  "lm-0038": {
    facts: [
      "Nero had himself cast in bronze by the sculptor Zenodorus, about 30 m high, for the entrance of his Golden House. After his death the statue was given rays round its head and became the Sun.",
      "Hadrian had it moved to make room for his temple. It took twenty-four elephants, and the statue stayed upright all the way.",
      "Commodus put his own head on it, with a club and a lion, and called himself Hercules. That was undone as soon as he had been killed, not twenty years before the day of this game.",
      "The Colosseum probably has its name from this statue.",
    ],
    today: "The statue was last mentioned in the fourth century, and nobody knows what became of it. Its brick base stood until 1936, when it was removed for Mussolini's new road. Today only the outline can be seen beside the Colosseum.",
    photos: [
      { file: "colossus-base.jpg", shows: "The base of the statue in an old photograph, before 1936. It is the low block in front.", by: "Wellcome Images", licence: "CC BY 4.0", source: "https://commons.wikimedia.org/wiki/File:Base_of_the_Colossus_of_Nero,_Coliseum,_Rome,_Italy_Wellcome_M0000104.jpg", size: [1100, 819] },
    ],
    read: "Colossus of Nero",
  },
  "lm-0039": {
    facts: [
      "The name means sweating turning post. It looked like the cones at the ends of a racecourse, and the water seeped down its sides instead of spouting up.",
      "A triumph turned the corner here, from the road along the Palatine into the Sacred Way.",
      "Seneca, long before, complains of a man who tested his trumpets at a fountain of this name. So there was an older one, and remains of a fountain from the time of Augustus have been found close by.",
    ],
    today: "The core stood 9 m high until 1936. Then it was pulled down for a parade ground and a road. The round foundation has been dug out since.",
    stands: true,
    photos: [
      { file: "meta-sudans-1858.jpg", shows: "A photograph of 1858. The stump of the fountain stands at the right, in front of the Colosseum.", by: "Tommaso Cuccioni", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:Tommaso_Cuccioni_Colosseo_1858.jpg", size: [500, 366] },
    ],
    read: "Meta Sudans",
  },
  "lm-0040": {
    facts: [
      "The gladiators could walk to work under the ground. A tunnel led from the school to the cellars of the Colosseum.",
      "About 3,000 people could watch them train on the small stand round the practice arena.",
      "On the last night of 192 the emperor Commodus was going to sleep among the gladiators, and to step out from their school in the morning as consul with a sword in his hand. He was strangled in his bath the same evening, by an athlete.",
    ],
    today: "About half of the arena and a row of cells, found by chance in 1937. The other half is under the street and the houses. One can look down into it from the pavement beside the Colosseum.",
    stands: true,
    photos: [
      { file: "ludus-magnus.jpg", shows: "The cells of the gladiators and the curve of the arena, with the Colosseum behind.", by: "Jastrow", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:Ludus_magnus_Rome_2006.jpg", size: [1100, 731] },
    ],
    read: "Ludus Magnus",
  },
  "lm-0041": {
    facts: [
      "The hunts were the morning show in the arena, and so the men who fought beasts had the Morning School. At noon condemned people were killed, and the gladiators came in the afternoon.",
      "Seneca looked in one midday and was horrified. In the morning, he wrote, men are thrown to the lions and bears, at noon to the crowd.",
      "A gravestone names a doctor of this school. The wounds must have given him plenty to do.",
    ],
    today: "Nothing can be seen. The school is known from texts and inscriptions, and its place south of the Colosseum is the best guess.",
    read: "Ludus Magnus",
  },
  "lm-0042": {
    facts: [
      "The Colosseum had stage machines that made hills rise with whole woods on them, and let animals jump out of the ground. The gear for that had to be kept somewhere.",
      "We know the depot mostly from the inscriptions of the slaves and freedmen of the emperor who ran it.",
    ],
    today: "Nothing is left. The place near the Colosseum is worked out from the late lists of buildings.",
  },
  "lm-0043": {
    facts: [
      "The sailors from the naval base at Misenum handled the giant awning of the Colosseum with ropes and pulleys. Nobody else had the practice.",
      "Commodus once thought that the crowd was laughing at him. He is said to have ordered these sailors to fall on the people in their seats.",
    ],
    today: "Nothing is left. A piece of the marble plan and the late lists name the camp.",
  },
  "lm-0044": {
    facts: [
      "It held more than eight million litres. The openings between the halls are not in line with each other, so that the water had to wind its way through and did not stand still.",
      "The name Seven Halls comes from the time when only seven of the nine could be seen.",
      "The famous statue of Laocoon and the snakes was found in a vineyard close by in 1506. Michelangelo was among the first to see it.",
      "In the fourth century somebody built a fine house on the roof.",
    ],
    today: "The halls are still there, with the waterproof plaster on their walls. They can be visited now and then.",
    stands: true,
    photos: [
      { file: "sette-sale.jpg", shows: "The front of the cistern on the Oppian hill.", by: "Lalupa", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Monti_-_le_sette_sale_1110654.JPG", size: [1100, 825] },
    ],
    read: "The Seven Halls",
  },
  "lm-0045": {
    facts: [
      "A rich man named Vedius Pollio had his palace here. He was known for throwing clumsy slaves to his eels. When Augustus inherited the house he tore it down, so that nothing should remind people of Pollio, and gave the ground to the public.",
      "A single vine shaded all the walks, writes Pliny, and gave twelve jars of wine a year.",
    ],
    today: "Nothing is left above the ground. We know the plan from the marble plan of the city.",
    read: "Porticus of Livia",
  },
  "lm-0046": "lm-0001",
  "lm-0047": {
    facts: [
      "Trajan celebrated his victory over the Dacians with games on 123 days. Ten thousand gladiators fought and eleven thousand animals were killed, says Cassius Dio.",
      "Many gladiators were prisoners of war and at first fought with the weapons of their own people. Later the types were simply roles, and anyone might be a Thracian. Free men signed up too, for the money.",
    ],
    today: "Nothing is left to see. The Dacian and the Gallic school are named in the late lists, and a piece of the marble plan has been read as one of them.",
  },
  "lm-0048": "lm-0047",
  "lm-0049": {
    facts: [
      "Gladiators trained with blunt or wooden weapons. The sharp ones were kept locked up, and with good reason: in 73 BC Spartacus and his friends had got out of their school with kitchen knives and found a cart full of gladiators' weapons on the road.",
    ],
    today: "Nothing is left. Only the late lists name the building.",
  },
  "lm-0050": {
    facts: [
      "In 53 BC the Parthians had destroyed a Roman army and taken its standards. Augustus got them back in 20 BC by bargaining, and celebrated as if he had won a war.",
      "Long lists in marble of all the consuls and all the triumphs since the founding of the city were most probably fixed to this arch. They are among our best sources for Roman dates, and Michelangelo designed the frame in which they hang on the Capitol.",
    ],
    today: "Foundations of the piers and a few carved blocks beside the temple of Caesar.",
    stands: true,
    photos: [
      { file: "arch-of-augustus.jpg", shows: "Blocks of the arch by the temple of Caesar.", by: "Jennywiki66", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Arch_of_Augustus_Ruins.jpg", size: [1100, 733] },
    ],
    read: "Arch of Augustus, Rome",
  },
  "lm-0051": {
    facts: [
      "In AD 9 three legions were wiped out in the forest of Germany. Augustus is said to have knocked his head on the door and cried: Varus, give me back my legions.",
      "Each legion had lost its eagle. Two of them had been won back when this arch was put up in AD 16, and the third came home under Claudius.",
    ],
    today: "Foundations and some blocks beside the Basilica Julia. A relief on the Arch of Constantine shows the arch as it stood here in the fourth century.",
    stands: true,
    read: "Arch of Tiberius",
  },
  "lm-0052": {
    facts: [
      "The Romans themselves no longer knew what lay under the black stones. Some said the grave of Romulus, others that of the shepherd who brought him up. It was a place of bad luck.",
      "In 1899 Giacomo Boni dug below and found an altar and a block of stone with one of the oldest Latin texts we have, from about 550 BC. The lines run up and down like the furrows of a plough.",
      "Not much of it can be read. It curses whoever harms the place, and it names a king, recei. So the kings of Rome were not only a story.",
    ],
    today: "The black paving is still there, under a roof, with the altar and the stone below it. The stone in the photograph is a copy.",
    stands: true,
    photos: [
      { file: "lapis-niger.jpg", shows: "A copy of the stone with the old text, in the museum at the Baths of Diocletian.", by: "Sailko", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Terme_di_diocleziano,_lapis_niger,_02.JPG", size: [636, 900] },
    ],
    read: "Lapis Niger",
  },
  "lm-0053": {
    facts: [
      "The Romans had three stories about it. In the best one a chasm opened here, and the oracle asked for the most precious thing that Rome had. The young Marcus Curtius said that this was courage, and rode into it in full armour.",
      "Each year people of every rank threw a coin in here for the health of Augustus.",
      "In January 69 the old emperor Galba was tipped out of his chair at this spot and killed by soldiers. He was the first of the four emperors of that year.",
    ],
    today: "The paved hollow lies in the middle of the Forum. A relief of the rider was found near it in 1553. The one on the spot is a copy, the old one is on the Capitol.",
    stands: true,
    photos: [
      { file: "lacus-curtius.jpg", shows: "The place in the Forum today.", by: "MM", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:RomaForoRomanoLacusCurtius.jpg", size: [936, 638] },
      { file: "lacus-curtius-relief.jpg", shows: "The old relief: Curtius rides into the chasm.", by: "Lalupa", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Campitelli_-_Campidoglio_Tabularium_-_Lacus_Curtius_1020814_-_cropped.jpg", size: [900, 529] },
    ],
    read: "Lacus Curtius",
  },
  "lm-0054": {
    facts: [
      "Cloacina was the goddess of the great drain that runs under this spot. She was later joined with Venus. People said that Romans and Sabines had cleansed themselves here with myrtle after their war.",
      "Livy sets one of the darkest tales of Rome here. A judge wanted young Verginia for himself and declared her a slave. Her father took a knife from a butcher's stall beside the shrine and killed her, so that she should die free. The judge and his colleagues were driven out.",
    ],
    today: "A round marble base in the ground in front of the Basilica Aemilia. We know how it looked from a coin of 42 BC.",
    stands: true,
    photos: [
      { file: "venus-cloacina.jpg", shows: "The round base of the shrine.", by: "Brian Ahola", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Sacrum_Cloacina.jpg", size: [1100, 500] },
    ],
    read: "Shrine of Venus Cloacina",
  },
  "lm-0055": {
    facts: [
      "When Rome was at peace with everybody, the doors were shut. In seven hundred years up to Augustus that had happened twice. He was proud to have closed them three times.",
      "In 537, when the Goths lay before the city, some people secretly tried to open the doors again, as in the old days. Rome had been Christian for two hundred years. They only managed to bend them a little on their hinges.",
    ],
    today: "Nothing has been found. We know its look from coins of Nero.",
    read: "Temple of Janus (Roman Forum)",
  },
  "lm-0056": {
    facts: [
      "Castor and Pollux are said to have watered their horses here after a battle, and to have brought Rome the news that it was won.",
      "The water was thought to be healthy and was fetched for the sick and for sacrifices.",
      "Statues of the twins with their horses stood in the basin. They were found there in pieces, and they are now in the Forum museum.",
    ],
    today: "The basin, the small shrine and the well-head, which were found in 1900. The text on the well names the man who gave it, Marcus Barbatius Pollio.",
    stands: true,
    photos: [
      { file: "lacus-juturnae.jpg", shows: "The well-head and the altar in front of the shrine.", by: "Michiel1972", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:BronJutarna.jpg", size: [850, 566] },
    ],
    read: "Lacus Juturnae",
  },
  "lm-0057": {
    facts: [
      "The Romans looked after old trees like monuments. If a holy fig began to die, that was a bad omen for the state, and the priests planted a new one.",
      "Pliny says that this fig and the olive came up by themselves, and that the shade was welcome to the people.",
    ],
    today: "A fig, an olive and a vine have been planted again at the same place in the Forum, in 1956.",
  },
  "lm-0058": {
    facts: [
      "Statues on columns were the greatest honour the city could give. They lifted a man above everybody else, as Pliny puts it.",
      "In the time of this game such columns are mostly known from pictures and texts. The tall brick bases that one sees along the Forum today are about a century younger, from the time of Diocletian.",
      "The last one of all was set up in 608 for the emperor Phocas, a cruel man who never came to Rome. It was the last monument of the ancient Forum, and it still stands.",
    ],
    today: "Seven brick bases in front of the Basilica Julia, all later than this game. Two of the columns were put back up on them around 1900.",
    stands: true,
    read: "Column of Phocas",
  },
  "lm-0059": {
    facts: [
      "The historian Sallust paid for his garden with what he had taken as governor in Africa. He then wrote books about the greed that was ruining Rome.",
      "The emperors kept it as a second home. Nerva died of a fever in the house in 98.",
      "Many famous statues come from this quarter. The Dying Gaul was probably found here, and with him the Gaul who kills himself beside his wife.",
      "In 410 the Goths came in through the gate next to it and burned the house.",
    ],
    today: "The great domed hall stands in the middle of Piazza Sallustio, 14 m below the street, with a modern city all round it.",
    stands: true,
    photos: [
      { file: "gardens-of-sallust.jpg", shows: "The domed hall from the inside.", by: "Lalupa", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Horti_sallustiani_-_aula_adrianea_1120885.JPG", size: [656, 900] },
      { file: "gardens-of-sallust-outside.jpg", shows: "The hall from Piazza Sallustio.", by: "Lalupa", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Horti_sallustiani_-_aula_e_edificio_a_destra_-_1120916.JPG", size: [675, 900] },
      { file: "dying-gaul.jpg", shows: "The Dying Gaul, which probably stood in these gardens.", by: "antmoose", licence: "CC BY 2.0", source: "https://commons.wikimedia.org/wiki/File:Dying_gaul.jpg", size: [900, 732] },
    ],
    read: "Gardens of Sallust",
  },
  "lm-0060": {
    facts: [
      "The ground had been the burial place of the poor. Maecenas covered it with good earth, and Horace, who was his guest, wrote how pleasant it now was to walk where white bones had lain.",
      "Nero is said to have watched the great fire of 64 from the tower in these gardens and to have sung of the fall of Troy.",
      "Cassius Dio says that Maecenas was the first in Rome to build a pool of warm water for swimming.",
    ],
    today: "One room, half sunk in the ground. It was probably a cool dining hall for the summer, with water running down the steps at its end. Of the painted gardens on its walls only faint traces are left.",
    stands: true,
    photos: [
      { file: "auditorium-of-maecenas.jpg", shows: "The hall with its steps, found in 1874.", by: "SpirosIonas", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Auditorium_mecenate_1.jpg", size: [1100, 731] },
    ],
    read: "Gardens of Maecenas",
  },
  "lm-0061": {
    facts: [
      "In AD 40 envoys of the Jews of Alexandria came here to plead for their lives. Philo, who led them, tells how Caligula ran from room to room giving orders about windows and pictures, while they hurried after him. Then he asked why they did not eat pork.",
      "A few months later Caligula was murdered, and his body was hastily half burned and buried in these gardens. Suetonius says that the gardeners saw ghosts until his sisters gave him a proper funeral.",
      "In 1874 the portrait of Commodus as Hercules was found here in an underground room.",
    ],
    today: "Part of a room with marble and gardens is shown in a museum under an office block at Piazza Vittorio, opened in 2021. The marble floor of the long corridor and the statues are in the Capitoline Museums.",
    stands: true,
    photos: [
      { file: "horti-lamiani-floor.jpg", shows: "The floor of the long corridor, of alabaster and other coloured stones.", by: "Sailko", licence: "CC BY 3.0", source: "https://commons.wikimedia.org/wiki/File:Opus_sectile_da_pavimento_galleria_horti_lamiani,_02.JPG", size: [1100, 825] },
      { file: "commodus.jpg", shows: "Commodus dressed as Hercules, found in these gardens.", by: "Marie-Lan Nguyen", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:Commodus_Musei_Capitolini_MC1120.jpg", size: [600, 900] },
    ],
    read: "Horti Lamiani",
  },
  "lm-0062": {
    facts: [
      "Lucullus brought the cherry tree to Rome from the shores of the Black Sea. His dinners were so grand that we still call a feast Lucullan.",
      "The gardens brought bad luck. In 47 Messalina, the wife of Claudius, wanted them and drove the owner, Valerius Asiaticus, to his death. A year later she was killed in the same garden.",
    ],
    today: "The Villa Medici and the church at the top of the Spanish Steps stand on the terraces. Some walls lie beneath them.",
    read: "Gardens of Lucullus",
  },
  "lm-0063": {
    facts: [
      "Stator means the one who makes them stand. In the war with the Sabines the Romans were running away when Romulus promised Jupiter a temple, and they stood their ground.",
      "On 8 November 63 BC the Senate met here, and Cicero turned on Catiline to his face: how long will you abuse our patience? The others moved away from the bench where Catiline sat.",
    ],
    today: "Not found for certain. A large base beside the Arch of Titus was long taken for it, and other places have been proposed.",
    read: "Temple of Jupiter Stator (3rd century BC)",
  },
  "lm-0064": {
    facts: [
      "Hadrian built the bridge for his own funeral procession. It was ready in 134, four years before he died.",
      "For centuries nearly all pilgrims to Saint Peter's crossed it. In 1450 a mule took fright in the crowd, a parapet gave way, and some 170 people were trampled or drowned.",
      "The angels were made after designs by Bernini, from 1668 on. Each carries something from the death of Christ. A wit called them the breezy maniacs of the bridge.",
    ],
    today: "The three arches in the middle are Hadrian's and carry people to this day. Those at the ends were rebuilt in the 1890s, when the river was given its walls.",
    stands: true,
    photos: [
      { file: "pons-aelius.jpg", shows: "The bridge from upstream, with Saint Peter's behind it.", by: "Jebulon", licence: "CC0", source: "https://commons.wikimedia.org/wiki/File:Sant%27Angelo_bridge,_dusk,_Rome,_Italy.jpg", size: [1100, 553] },
      { file: "pons-aelius-angels.jpg", shows: "On the bridge, between the angels.", by: "Thomas Wolf, www.foto-tw.de", licence: "CC BY-SA 3.0 de", source: "https://commons.wikimedia.org/wiki/File:Engelsburg_und_Engelsbr%C3%BCcke_abends.jpg", size: [900, 584] },
    ],
    read: "Ponte Sant'Angelo",
  },
  "lm-0065": {
    facts: [
      "The name is medieval. The bridge may be Nero's or already Caligula's. Both had gardens and a racecourse on the far bank.",
      "It was given up early, probably because it stood so close to Hadrian's bridge, which had a fortress to guard it.",
    ],
    today: "When the Tiber is low, stumps of the piers rise out of the water beside the Ponte Vittorio Emanuele II.",
    stands: true,
    photos: [
      { file: "pons-neronianus.jpg", shows: "What the river shows of the piers at low water.", by: "Cold Shine", licence: "CC BY-SA 2.5", source: "https://commons.wikimedia.org/wiki/File:Remains_of_Neronian_Bridge,_Rome,_Italy.jpg", size: [1100, 825] },
    ],
    read: "Pons Neronianus",
  },
  "lm-0066": {
    facts: [
      "Nobody knew of this bridge until a boundary stone with its name was found, set up under Claudius.",
      "In the 1880s the river was given its high walls, and the workmen came on four piers under water, 160 m above the Ponte Sisto.",
    ],
    today: "Nothing can be seen. The Ponte Sisto close by was built in the 1470s on the ruins of another Roman bridge.",
    read: "Pons Agrippae",
  },
  "lm-0067": {
    facts: [
      "The builder put his name over the arches in large letters, four times: Lucius Fabricius, in charge of the roads, had this made and approved it. In smaller letters two consuls of 21 BC add that they had found it in order. There had been a great flood shortly before.",
      "In a satire by Horace a bankrupt art dealer wants to jump from this bridge. A philosopher talks him out of it: everyone else is mad too.",
    ],
    today: "It has been in use without a break for more than two thousand years, and it is still a footbridge. Romans call it the bridge of the four heads, after two old pillars with faces on the parapet.",
    stands: true,
    photos: [
      { file: "pons-fabricius.jpg", shows: "The bridge and the Tiber island.", by: "Pascal Reusch", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Ponte_Quattro_Capi.jpg", size: [1100, 733] },
    ],
    read: "Pons Fabricius",
  },
  "lm-0068": {
    facts: [
      "Nobody knows which Cestius built it. It may have been one of the family whose best known member lies under the pyramid.",
      "Around 370 it was built anew, partly with stones from the theatre of Marcellus, which was already falling to pieces.",
    ],
    today: "The Roman bridge was taken down between 1888 and 1892, because the river had been made wider. The middle arch was put together again, in large part from the old stones. The two arches beside it are new.",
    stands: true,
    photos: [
      { file: "pons-cestius.jpg", shows: "The bridge today.", by: "Blackcat", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:2012-05-15_Roma_ponte_Cestio_da_ponte_Garibaldi_1.jpg", size: [1100, 824] },
      { file: "pons-cestius-1880.jpg", shows: "The Roman bridge in about 1880, before it was taken down.", by: "D'Alessandri", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:Ponte_Cestio,_Rome,_Italy._Pic_01.jpg", size: [900, 624] },
    ],
    read: "Pons Cestius",
  },
  "lm-0069": {
    facts: [
      "In 222 the body of the murdered emperor Elagabalus was dragged through the city and thrown into the Tiber from this bridge, says his life in the Historia Augusta.",
      "Popes repaired it again and again after floods. On Christmas Eve 1598 the worst flood in the history of the city took half of it away, and that was the end.",
      "For a time people hung a footbridge of iron from what was left.",
    ],
    today: "One arch in the middle of the river, called Ponte Rotto, the broken bridge. Its piers are Roman. The dragons on it belong to Pope Gregory XIII, who repaired it in 1575.",
    stands: true,
    photos: [
      { file: "pons-aemilius.jpg", shows: "The last arch of the bridge.", by: "wsmith", licence: "CC BY 2.0", source: "https://commons.wikimedia.org/wiki/File:Roma-Ponte_rotto02.jpg", size: [1024, 681] },
    ],
    read: "Pons Aemilius",
  },
  "lm-0070": {
    facts: [
      "Here Horatius Cocles is said to have held up a whole Etruscan army while his friends broke down the bridge behind him. Then he jumped into the river in his armour and swam home.",
      "No iron might be used on it, not even a nail. Priests looked after it, and our word pontiff may come from bridge-builder.",
      "Every May the Vestals threw figures of rushes from it into the Tiber. The Romans themselves no longer knew why.",
    ],
    today: "Nothing is left. A modern bridge a little further down has its name.",
    read: "Pons Sublicius",
  },
  "lm-0071": {
    facts: [
      "It is one of the first large buildings made of concrete, and it showed what the new stuff could do.",
      "The name comes from a few letters on the marble plan. Some scholars read them differently and take the building for the sheds of the war fleet, in which the ships were kept dry in winter. Then the name would belong elsewhere.",
    ],
    today: "Pieces of wall and some arches between the blocks of flats in the Testaccio quarter, around Via Marmorata and Via Rubattino.",
    stands: true,
    photos: [
      { file: "porticus-aemilia.jpg", shows: "Arches of the great hall among the houses of Testaccio.", by: "Lalupa", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Testaccio_-_porticus_Aemilia_1120517.JPG", size: [1100, 825] },
    ],
    read: "Porticus Aemilia",
  },
  "lm-0072": {
    facts: [
      "Hadrian was not loved by the Senate, which at first did not want to make him a god. Antoninus Pius insisted, and that may be why he was called Pius, the dutiful.",
      "On the base stood women who stand for the provinces of the empire, each in the dress of her country. Hadrian had travelled through nearly all of them.",
      "The square in front is called Piazza di Pietra, the square of stone, after the blocks that were taken from the temple.",
    ],
    today: "Eleven columns, 15 m tall, with a piece of the wall behind them. They are the front of an office building. It was the customs house of the popes, then the stock exchange, and it now belongs to the chamber of commerce.",
    stands: true,
    photos: [
      { file: "hadrianeum.jpg", shows: "The columns of the long side in Piazza di Pietra.", by: "Labicanense", licence: "CC BY 4.0", source: "https://commons.wikimedia.org/wiki/File:Tempio_di_Adriano_-_esterno.jpg", size: [1100, 596] },
      { file: "hadrianeum-trophy.jpg", shows: "Captured arms, from between the figures of the provinces.", by: "© José Luiz Bernardes Ribeiro", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Reliefs_from_the_Temple_of_Hadrian_-_Palazzo_dei_Conservatori_-_Musei_Capitolini_-_Rome_2016.jpg", size: [900, 682] },
    ],
    read: "Temple of Hadrian",
  },
  "lm-0073": {
    facts: [
      "They were the first public baths on this scale. When Agrippa died in 12 BC he left them to the people of Rome, and bathing was free.",
      "In front of them stood the statue of an athlete scraping himself clean, by Lysippus. Tiberius liked it so much that he took it home to his bedroom. The crowd in the theatre shouted until he gave it back.",
      "For the baths Agrippa built an aqueduct of his own, the Aqua Virgo. It still feeds the Trevi Fountain.",
    ],
    today: "Half of a round hall, 25 m across, stands between the houses in a street that is named after it, Via dell'Arco della Ciambella. Ciambella is a ring-shaped cake.",
    stands: true,
    photos: [
      { file: "baths-of-agrippa.jpg", shows: "What stands of the round hall.", by: "Txo", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Roma_Termas_de_Agripa_1.jpg", size: [1100, 789] },
      { file: "baths-of-agrippa-street.jpg", shows: "The broken edge of the wall between the houses of Via dell'Arco della Ciambella.", by: "Chabe01", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Thermes_Agrippa_-_Rome_(IT62)_-_2021-08-30_-_2.jpg", size: [675, 900] },
    ],
    read: "Baths of Agrippa",
  },
  "lm-0074": {
    facts: [
      "Caesar planned it so that the people could vote under a roof and in the shade. By the time it was finished there was little left to vote on, and in AD 14 Tiberius moved the elections to the Senate.",
      "It turned into a place for shows and for expensive shops. Martial describes a man who spends the whole day there looking at ivory, slave boys and crystal, and goes home with two cups for a penny.",
    ],
    today: "A long brick wall with niches right beside the Pantheon. It belonged to the colonnade along the west side.",
    stands: true,
    photos: [
      { file: "saepta-julia.jpg", shows: "The wall in the ditch along the side of the Pantheon.", by: "Institute for the Study of the Ancient World from New York, United States of America", licence: "CC BY 2.0", source: "https://commons.wikimedia.org/wiki/File:The_Pantheon_(III)_(4924153315).jpg", size: [604, 900] },
    ],
    read: "Saepta Julia",
  },
  "lm-0075": {
    facts: [
      "\"What was worse than Nero? What is better than Nero's baths?\" wrote Martial.",
      "At the opening Nero gave free oil to the senators and knights, in the Greek way. The old families were not amused.",
      "Later emperors copied the plan, with its great rooms in one line and everything else the same on both sides of it.",
    ],
    today: "Two columns beside the church of Sant'Eustachio and a huge granite basin, now a fountain by the Senate. Some of it may come from the rebuilding under Severus Alexander, a few years after the time of this game. More walls lie in the cellars of the houses.",
    stands: true,
    photos: [
      { file: "baths-of-nero.jpg", shows: "Two columns of the baths, set up again beside Sant'Eustachio.", by: "Lalupa", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:S_eustachio_-_via_di_santEustachio_-_colonne_delle_terme_alessandrine_00934-5.JPG", size: [1100, 542] },
      { file: "baths-of-nero-basin.jpg", shows: "The granite basin, now a fountain.", by: "Sailko", licence: "CC BY 2.5", source: "https://commons.wikimedia.org/wiki/File:Fontana_di_palazzo_madama.JPG", size: [900, 675] },
    ],
    read: "Baths of Nero",
  },
  "lm-0076": {
    facts: [
      "The temples came to light in 1926, when a block of houses was torn down for new buildings. Nobody was sure which gods they belong to, so they are called A, B, C and D.",
      "The round one, B, is probably that of the Fortune of This Day. Catulus vowed it in 101 BC in the battle against the Cimbri. Parts of her statue were found, with a head as tall as a child.",
      "Behind them one sees a wall of the hall in which Caesar was killed.",
    ],
    today: "All four, well below the street, in the middle of the traffic. Since 2023 there are walkways between them. A colony of cats has lived here for decades and has its own shelter.",
    stands: true,
    photos: [
      { file: "largo-argentina.jpg", shows: "The sacred area, with the columns of temple A in the distance.", by: "Sotamies", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Curia_of_Pompey.jpg", size: [1100, 825] },
      { file: "largo-argentina-temple-b.jpg", shows: "The round temple B.", by: "Alessio Damato", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Rome_the_sacred_area_of_largo_argentina_20050922.jpg", size: [900, 634] },
    ],
    read: "Largo di Torre Argentina",
  },
  "lm-0077": {
    facts: [
      "Balbus came from Cadiz in Spain and was the last man outside the imperial family to hold a triumph. When his theatre was opened in 13 BC the Tiber was in flood, and he had to come in by boat.",
      "Four small columns of onyx in it were a wonder of the time, says Pliny.",
      "The court behind the stage has been dug layer by layer. In it lay a workshop of late antiquity, a glass kiln, convents and medieval houses, so one can follow one block of the city through two thousand years.",
    ],
    today: "Walls of the court, in the museum Crypta Balbi, which has been closed for building work at times. The rest is under the houses.",
    stands: true,
    photos: [
      { file: "crypta-balbi.jpg", shows: "The outer wall of the court, inside the museum.", by: "Szilas", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:Crypta_Balbi,_courtyard.jpg", size: [600, 900] },
    ],
    read: "Theatre of Balbus",
  },
  "lm-0078": {
    facts: [
      "In front of the two temples stood a troop of bronze horsemen, the companions of Alexander the Great who had died at the Granicus. Lysippus had made them. A Roman general brought them home from Macedonia.",
      "It was restored after a fire in 203, and the names of Severus and Caracalla stand on the front. That was seven years before the day of this game.",
      "From the Middle Ages to the nineteenth century it was the fish market. A stone tablet still orders that the heads of large fish, up to the first fins, go to the city magistrates.",
      "The Jewish ghetto was round it. On 16 October 1943 German soldiers gathered the Jews of Rome here. Over a thousand were sent to Auschwitz, and sixteen came back.",
    ],
    today: "The gate, with its gable and some columns. The brick arch in it was put in after an earthquake in the fifth century.",
    stands: true,
    photos: [
      { file: "porticus-octaviae.jpg", shows: "The gate of the portico.", by: "Jensens and Ptyx", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:Portico_Octavia_Rome_2.jpg", size: [1100, 783] },
    ],
    read: "Porticus Octaviae",
  },
  "lm-0079": {
    facts: [
      "It never had proper seats. It was rather a big open square, where markets and meetings were held and where generals drew up their men for a triumph.",
      "In 2 BC Augustus had it flooded, and 36 crocodiles were hunted in it.",
    ],
    today: "It lies under the streets of the old ghetto. Pieces of the paving have been found.",
    read: "Circus Flaminius",
  },
  "lm-0080": {
    facts: [
      "Cestius left orders in his will: the tomb had to be ready in 330 days. It was, and the text on it says so. Egypt had just become Roman, and things Egyptian were in fashion.",
      "He also wanted costly carpets laid in with him, but a new law against luxury forbade it. His heirs sold them and put up two statues instead.",
      "In the Middle Ages it was taken for the tomb of Remus.",
    ],
    today: "It stands whole, 36 m high, because the city wall was built right through it. It has been white again since a cleaning that a Japanese businessman paid for. The poets Keats and Shelley lie in the cemetery behind it.",
    stands: true,
    photos: [
      { file: "pyramid-of-cestius.jpg", shows: "The pyramid of Cestius.", by: "Livioandronico2013", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Piramide_Cestia.jpg", size: [960, 900] },
      { file: "pyramid-of-cestius-wall.jpg", shows: "The pyramid in the later city wall, beside the Porta San Paolo.", by: "Sergio D’Afflitto", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Piazzale_Ostiense_Piramide_porta_san_Paolo.jpg", size: [900, 600] },
      { file: "pyramid-of-cestius-inside.jpg", shows: "The small painted room inside.", by: "Alessio Damato", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Pyramid_Caius_Cestius_room_inside.jpg", size: [675, 900] },
    ],
    read: "Pyramid of Cestius",
  },
  "lm-0081": {
    facts: [
      "Everybody calls it the state archive, but the name rests on one inscription that was seen here in the fifteenth century and is now lost. Some scholars think that a temple stood on top.",
      "In the Middle Ages salt was stored in it. The salt ate the stone away, and one can still see how thin some of the pillars have become.",
      "Michelangelo gave the building above it its present shape. It has been the city hall of Rome since the twelfth century.",
    ],
    today: "The whole lower part, with the gallery, from which one looks over the Forum. It belongs to the Capitoline Museums.",
    stands: true,
    photos: [
      { file: "tabularium.jpg", shows: "The grey blocks at the foot of the city hall are the Tabularium. In front stand the last columns of two temples.", by: "xiquinhosilva", licence: "CC BY 2.0", source: "https://commons.wikimedia.org/wiki/File:09780_-_Rome_-_Roman_Forum_(3505061312).jpg", size: [800, 600] },
    ],
    read: "Tabularium",
  },
  "lm-0082": {
    facts: [
      "In 121 BC the consul Opimius had Gaius Gracchus and some 3,000 of his followers killed, and then built a temple to harmony. One night somebody wrote on it: a work of mad discord makes a temple of Concord.",
      "On 5 December 63 BC the Senate met here to decide about the men who had plotted with Catiline. Caesar asked for prison, Cato for death. They were strangled that evening, a few steps from here.",
      "Tiberius filled the new temple with works of art, and it was as much a museum as a shrine.",
    ],
    today: "The base, overgrown, and the great doorstep with a mark for the staff of Mercury. A piece of the rich marble cornice is on the Capitol.",
    stands: true,
    photos: [
      { file: "temple-of-concord.jpg", shows: "What is left of the base, below the Capitol.", by: "Cassius Ahenobarbus", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Temple-concorde-vestiges.jpg", size: [1100, 734] },
    ],
    read: "Temple of Concord",
  },
  "lm-0083": {
    facts: [
      "Vespasian, a man of dry wit, felt his end coming and said: \"Dear me, I think I am turning into a god.\" He was right.",
      "The frieze shows the tools of a sacrifice: a knife, an axe, a jug, a bowl, and the skull of an ox.",
    ],
    today: "Three columns at the corner. Around 1811 they stood up to their capitals in earth and leaned. The architect Camporesi, with Valadier, took the beam down, dug the columns free and set it all up again.",
    stands: true,
    photos: [
      { file: "temple-of-vespasian.jpg", shows: "The three columns in front of the Tabularium.", by: "MM", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:RomaForoRomanoTempioVespasiano.JPG", size: [572, 900] },
      { file: "temple-of-vespasian-frieze.jpg", shows: "A piece of the cornice and frieze, put together again in the Tabularium.", by: "Lalupa", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:010218_campidoglio_Tabularium_03.JPG", size: [492, 531] },
    ],
    read: "Temple of Vespasian and Titus",
  },
  "lm-0084": {
    facts: [
      "Romans were not punished with prison. This was the place where the enemies of the state waited for their death.",
      "The African king Jugurtha was let down into the lower room in 104 BC and called out how cold this bath was. He starved to death. Vercingetorix, who had led the Gauls against Caesar, was kept for six years and strangled after the triumph.",
      "When Catiline's friends had been killed here, Cicero went out to the crowd and said a single word: vixerunt, they have lived.",
      "Christians later told that Saint Peter lay here in chains and made a spring rise to baptise his guards. The spring is real, and older than the prison.",
    ],
    today: "Both rooms, one above the other, below the church of San Giuseppe dei Falegnami. The hole in the floor through which the prisoners were lowered is still there.",
    stands: true,
    photos: [
      { file: "carcer.jpg", shows: "The lower room, with a later altar.", by: "Chris 73", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Mamertine_Prison.jpg", size: [1100, 475] },
      { file: "carcer-church.jpg", shows: "The church on top. The prison is behind the lowest wall.", by: "ThePhotografer", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:San_Giuseppe_dei_Falegnami_(Roma)_-_Facciata_(Mamertinum).jpg", size: [612, 900] },
    ],
    read: "Mamertine Prison",
  },
  "lm-0085": {
    facts: [
      "Caligula stretched the palace down to the Forum, and used the temple of Castor and Pollux as his front hall. He liked to sit between the statues of the twins and let people worship him.",
      "Guards of the palace scratched drawings and jokes on the walls of their rooms.",
      "In the sixteenth century Cardinal Farnese laid out one of the first botanical gardens of Europe on the roofs.",
    ],
    today: "The tall brick arches above the Forum. After nearly fifty years behind a fence they were opened again in 2023. The gardens still cover the palace itself.",
    stands: true,
    photos: [
      { file: "domus-tiberiana.jpg", shows: "The arches of the palace above the house of the Vestals.", by: "Laci30", licence: "CC BY 3.0", source: "https://commons.wikimedia.org/wiki/File:Rione_X_Campitelli,_00186_Roma,_Italy_-_panoramio_-_Laci30_(32).jpg", size: [1100, 825] },
      { file: "domus-tiberiana-gardens.jpg", shows: "The Farnese gardens on top.", by: "JTSH26", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Farnesinische_G%C3%A4rten_(Palatin)_Norden.jpg", size: [900, 600] },
    ],
    read: "Domus Tiberiana",
  },
  "lm-0086": {
    facts: [
      "The doctor Galen rented a room in the stores along the Sacred Way, perhaps in this one, for his treasures: medicines, cinnamon, instruments and most of his books. In the spring of 192 everything burned. He had meant to send copies away two months later.",
      "Pepper came from India, two or three years on the road and at sea. In 408 the Goth Alaric asked for gold, silver and 3,000 pounds of pepper to leave Rome alone.",
    ],
    today: "Walls of the stores lie under the floor of the great Basilica of Maxentius, which was built over them a hundred years after the time of this game.",
  },
  "lm-0087": {
    facts: [
      "Domitian built this forum with its temple for his favourite goddess. He was killed before it opened, and so it bears the name of Nerva, his successor.",
      "The frieze tells of Arachne, who wove better than Minerva herself and was turned into a spider for it.",
      "A few years after the time of this game, a man was tied to a stake in this square and choked with smoke from wet wood. He had sold favours at court that he could not deliver. A herald called out: he who sold smoke is punished with smoke.",
    ],
    today: "Two columns with the frieze and the figure of Minerva above. The temple stood until 1606. Then Pope Paul V had it torn down for the marble of his fountain on the Janiculum.",
    stands: true,
    photos: [
      { file: "forum-of-nerva.jpg", shows: "The two columns, called le Colonnacce. Minerva stands at the top.", by: "Alessandroferri", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Colonnacce_del_Foro_di_Nerva.jpg", size: [600, 900] },
      { file: "forum-of-nerva-frieze.jpg", shows: "The story of Arachne on the frieze.", by: "Institute for the Study of the Ancient World from New York, United States of America", licence: "CC BY 2.0", source: "https://commons.wikimedia.org/wiki/File:Forum_of_Nerva_(II)_(7556333616).jpg", size: [900, 675] },
    ],
    read: "Forum of Nerva",
  },
  "lm-0088": {
    facts: [
      "The geese of Juno saved the Capitol. When the Gauls climbed up one night in about 390 BC, the dogs slept, but the geese cackled and woke the guards.",
      "The first mint of Rome stood beside this temple. From her name, Moneta, come our words money and mint.",
    ],
    today: "Nothing is known for sure. Old walls in the garden beside the church of Santa Maria in Aracoeli may belong to it.",
    read: "Temple of Juno Moneta",
  },
  "lm-0089": {
    facts: [
      "It is often called the oldest shopping centre in the world. Many scholars now think that most of the 150 or so rooms were offices, in which the emperor's officials ran his forum and his supplies.",
      "The street through the middle is called Via Biberatica. That may come from bibere, to drink, after its taverns, but the name is known only from the Middle Ages.",
      "The great hall is roofed with six cross vaults in concrete, held at the sides by arches in the open air, as in a Gothic church a thousand years later.",
    ],
    today: "Almost everything, up to the third floor in places. In the Middle Ages it was a fortress, then a convent and a barracks. Now it is the museum of the imperial forums.",
    stands: true,
    photos: [
      { file: "trajans-market.jpg", shows: "The curved front. The tower above it is medieval.", by: "NikonZ7II", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Mercati_di_Traiano_-_Roma.jpg", size: [1100, 703] },
      { file: "via-biberatica.jpg", shows: "The Via Biberatica, with its shop doors.", by: "Greg O'Beirne", licence: "CC BY 2.5", source: "https://commons.wikimedia.org/wiki/File:ViaBiberaticaTrajansMarket_gobeirne.jpg", size: [900, 285] },
    ],
    read: "Trajan's Market",
  },
  "lm-0090": {
    facts: [
      "Six priestesses lived here. They were chosen at the age of six to ten and served for thirty years: ten to learn, ten to serve, ten to teach. After that they were free to marry, but few did.",
      "They had rights that no other Roman woman had. They made their own wills, sat in the best seats at the games, and could save a condemned man if they met him by chance.",
      "A Vestal who broke her vow was buried alive in a small room near the Colline Gate, with a lamp, some bread and a little water, since nobody might lay a hand on her.",
      "On one of the statue bases the name has been cut away. Only the C at its start was left. She may have been Claudia, who is said to have become a Christian in the fourth century.",
    ],
    today: "The court with its pools, the lower rooms and a row of statues of the head priestesses.",
    stands: true,
    photos: [
      { file: "house-of-vestals.jpg", shows: "The court from the Palatine.", by: "Andy Montgomery", licence: "CC BY-SA 2.0", source: "https://commons.wikimedia.org/wiki/File:House_of_the_Vestal_Virgins,_Roman_Forum._Viewed_from_the_Palatine_Hill._Rome._-_Flickr_-_Andy_Montgomery.jpg", size: [1100, 825] },
      { file: "house-of-vestals-statues.jpg", shows: "Statues of the head priestesses.", by: "Nickbigd", licence: "CC BY 2.5", source: "https://commons.wikimedia.org/wiki/File:Vestalvirgins11.jpg", size: [617, 576] },
    ],
    read: "House of the Vestals",
  },
  "lm-0091": {
    facts: [
      "The temple of Janus was the thanks of Gaius Duilius for the first victory that Rome ever won at sea, in 260 BC off Mylae. He hung the beaks of the captured ships on a column in the Forum.",
      "Which of the three temples belonged to which god is still under debate.",
      "The church is called Saint Nicholas in Prison, after a jail that was set up in the ruins in the early Middle Ages.",
    ],
    today: "Columns of all three, built into the walls of the church. Under its floor one can walk between their bases.",
    stands: true,
    photos: [
      { file: "three-temples.jpg", shows: "The side of the church, with six columns of one of the temples in the wall.", by: "DellaGherardesca", licence: "CC BY 4.0", source: "https://commons.wikimedia.org/wiki/File:Temple_of_Spes.jpg", size: [1100, 879] },
      { file: "three-temples-front.jpg", shows: "The front of the church, set between the temples.", by: "Ninfamania", licence: "CC BY 4.0", source: "https://commons.wikimedia.org/wiki/File:San_Nicola_in_Carcere_-_esterno.jpg", size: [615, 900] },
    ],
    read: "San Nicola in Carcere",
  },
  "lm-0092": {
    facts: [
      "Rostra means beaks. They were the rams of the ships that Rome had taken from Antium in 338 BC, and so every speaker's platform in the world is called a rostrum.",
      "In December 43 BC the head and the right hand of Cicero were nailed up here, on the orders of Mark Antony. He had spoken from this platform against him.",
      "Caesar moved it to this end of the Forum, and Augustus made it larger.",
    ],
    today: "The curved steps at the back and a front that was built up again in the last century from old blocks. One can still see the holes for the beaks.",
    stands: true,
    photos: [
      { file: "rostra.jpg", shows: "The front of the platform, built up again. The arch of Severus stands behind it.", by: "Sailko", licence: "CC BY 2.5", source: "https://commons.wikimedia.org/wiki/File:Rostra_foro_romano.JPG", size: [1100, 825] },
    ],
    read: "Rostra",
  },
  "lm-0093": {
    facts: [
      "In a room of this small house hung the shields and spears of Mars. If the spears began to rattle by themselves, it meant disaster. They are said to have done so in the night before Caesar was killed.",
      "In October a race was run on the Field of Mars, and one of the winning horses was killed. A runner brought its tail here fast enough for the blood to drip on the hearth.",
      "Regia means king's house. A piece of a black cup was found here with the word rex on it, from the sixth century BC.",
    ],
    today: "Low walls and blocks between the temples of Vesta, Caesar and Antoninus.",
    stands: true,
    photos: [
      { file: "regia.jpg", shows: "The remains of the Regia.", by: "sailko", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Regia_pano.jpg", size: [1100, 506] },
    ],
    read: "Regia",
  },
  "lm-0094": {
    facts: [
      "In 433 BC, during a plague, Rome vowed a temple to Apollo the healer. For four hundred years it was his only one in the city.",
      "Sosius had fought for Mark Antony at Actium, on the losing side. Augustus let him live, and he finished the temple, with pictures that praised the triumph of Augustus.",
      "In the gable stood Greek figures that were already some four hundred years old: Hercules and Theseus fighting the Amazons. They had been taken from a temple in Greece. They can be seen in the museum Centrale Montemartini.",
    ],
    today: "Three columns. They had fallen, and were set up again in 1940 when the old houses here were cleared away.",
    stands: true,
    photos: [
      { file: "temple-of-apollo.jpg", shows: "The three columns, with the theatre of Marcellus at the left.", by: "Diego Delso", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Templo_de_Apolo,_Roma,_Italia,_2022-09-16,_DD_33.jpg", size: [1100, 733] },
    ],
    read: "Temple of Apollo Sosianus",
  },
  "lm-0095": {
    facts: [
      "Tiberius and Livia began it, but took their time. It was Caligula who opened it in 37, with two days of games, 400 bears and as many beasts from Africa.",
      "Caligula is said to have built a bridge over its roof, from his palace to the Capitol, so that he could visit Jupiter as a neighbour.",
    ],
    today: "Never found. It must have stood behind the Basilica Julia, where there has been little digging. We know it from coins.",
    read: "Temple of Divus Augustus",
  },
  "lm-0097": {
    facts: [
      "Hadrian put up buildings all over the empire and did not put his name on them. This temple, for his adoptive father Trajan, is said to be the only one that bore it.",
    ],
    today: "Its place is argued over. Huge pieces of grey granite columns and a capital more than 2 m high lie near Trajan's Column. Under the Palazzo Valentini beside it, rich houses of late antiquity have been found instead of a temple.",
    read: "Temple of Trajan",
  },
  "lm-0098": {
    facts: [
      "This was the temple of the common people. Their officers, the aediles, had their office here, and decrees of the Senate were kept here for them to check.",
      "Two Greek artists painted it and signed their work in Greek verse. They are among the first artists in Rome whose names we know.",
      "At the feast of Ceres in April foxes were let loose in the Circus with burning torches tied to their tails. Ovid tries to explain it, without much success.",
    ],
    today: "Nothing has been found for certain.",
    read: "Aventine Triad",
  },
  "lm-0099": {
    facts: [
      "These men came from the legions in the provinces. The frumentarii among them had to do with corn at first. Then they became couriers, and in the end the emperor's secret police.",
      "Before a journey the soldiers gave gifts to Jupiter the Returner. The marble ship on the square in front of Santa Maria in Domnica may have been such a gift. Today's ship is a copy or a reworking from the sixteenth century.",
    ],
    today: "The camp lies under the round church of Santo Stefano Rotondo.",
    read: "Castra Peregrina",
  },
  "lm-0100": {
    facts: [
      "Nobody quite knew who Veiovis was. Some took him for a young Jupiter, others for a god of the underworld. His statue held arrows, and a goat stood beside it.",
      "In the dip between the two tops of the hill Romulus is said to have opened a refuge for runaways and outlaws, since his new city was short of people.",
    ],
    today: "The base, the doorstep and pieces of wall under the Capitoline Museums. The builders of the Tabularium left a notch in their wall for it. It was found in 1939, with the headless statue of the god, larger than life.",
    stands: true,
    photos: [
      { file: "temple-of-veiovis.jpg", shows: "The base of the temple, under the museum.", by: "© José Luiz Bernardes Ribeiro", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Temple_of_Veiovis_-_Tabularium_-_Rome_2016.jpg", size: [1100, 721] },
    ],
    read: "Temple of Veiovis",
  },
  "lm-0101": {
    facts: [
      "In Spain lightning passed so close to the litter of Augustus that it killed the slave who walked in front with a torch. He promised a temple to Jupiter the Thunderer.",
      "So many people came that Jupiter Best and Greatest next door complained to Augustus in a dream. Augustus answered that the Thunderer was only his doorkeeper, and hung bells on the gable, as at a house door.",
    ],
    today: "Nothing has been found.",
    read: "Temple of Jupiter Tonans",
  },
  "lm-0102": {
    facts: [
      "When the priests sacrificed to Good Faith, they wrapped their right hand in white cloth up to the fingers. The right hand was the seat of a man's word.",
      "Treaties with foreign peoples hung on the walls in bronze. In 133 BC senators met here before they went out and beat Tiberius Gracchus to death.",
    ],
    today: "Nothing is left for certain.",
  },
  "lm-0103": {
    facts: [
      "Six gods and six goddesses stood here in gilded bronze: Jupiter and Juno, Neptune and Minerva, Mars and Venus, Apollo and Diana, Vulcan and Vesta, Mercury and Ceres. They were the council of heaven.",
      "In 367 the city prefect Praetextatus put the statues back in their places. The emperors had long been Christians, and this was one of the last things done for the old gods in the Forum.",
    ],
    today: "Part of the colonnade with its rooms. It was dug out and put up again in the nineteenth century. The rougher columns are from that time.",
    stands: true,
    photos: [
      { file: "dii-consentes.jpg", shows: "The portico below the road to the Capitol.", by: "Ursus", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Forum_Portique_Dii_consentes.jpg", size: [1100, 764] },
    ],
    read: "Portico Dii Consentes",
  },
  "lm-0104": {
    facts: [
      "The Penates were the gods of the store cupboard, and the state had its own. Aeneas is said to have carried them out of burning Troy.",
      "Dionysius of Halicarnassus went in and saw two seated youths with spears, very old work, in a small dark room.",
    ],
    today: "Not found. The temple was near the present church of Santi Cosma e Damiano.",
  },
  "lm-0105": {
    facts: [
      "Pearls were the dearest thing one could buy. Caesar gave Servilia, the mother of Brutus, one that cost six million sesterces.",
      "Gravestones name pearl dealers, goldsmiths, garland makers and flute makers \"of the Sacred Way\". It was the best shopping street in Rome.",
    ],
    today: "Concrete foundations beside the road from the Forum up to the Arch of Titus. That this is the pearl dealers' portico is a guess.",
  },
  "lm-0106": {
    facts: [
      "Cloth dealers had their stores here. In the time of Severus they put up a small shrine to the spirit of the warehouse in the middle of the court.",
      "The rooms lay close to the Forum, below the cliff of the palace, and could be locked one by one. A place like this was a bank vault as much as a store.",
    ],
    today: "Walls of tufa and brick between the Forum and the church of San Teodoro.",
    stands: true,
    photos: [
      { file: "horrea-agrippiana.jpg", shows: "The court and its rooms, below the Palatine.", by: "Lalupa", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Horrea_agrippiana_large_P1080790.JPG", size: [1100, 383] },
    ],
  },
  "lm-0107": {
    facts: [
      "Nero opened it in 59, and it is shown on his coins with two floors and a dome. A macellum sold what the rich ate: fish, game, meat and delicacies.",
      "It was long thought that the round church of Santo Stefano was the old market. Digging has shown that the church was built new in the fifth century, over a barracks.",
    ],
    today: "Not found.",
  },
  "lm-0108": {
    facts: [
      "The horse guards were big men from the Rhine and the Danube. In 312 they fought for Maxentius against Constantine at the Milvian Bridge, and lost.",
      "Constantine dissolved the guard, tore down the camp and gave the ground to the Church. He built the first great church of Rome on it.",
    ],
    today: "Walls of the camp lie under the basilica of Saint John Lateran, and one can still visit parts of them at times.",
    stands: true,
    read: "Castra Nova equitum singularium",
  },
  "lm-0109": {
    facts: [
      "On the plaster of the back wall people scratched what came into their heads. Some of it is Virgil, the first lines of the Aeneid. So there may have been a school here, and these may be exercises of its pupils.",
      "The name, the hall of the bankers, is only known from late lists.",
    ],
    today: "Most of the pillars and some of the vaults, behind the temple of Venus in Caesar's Forum.",
    stands: true,
    photos: [
      { file: "basilica-argentaria.jpg", shows: "The pillars of the portico behind Caesar's Forum.", by: "Cassius Ahenobarbus", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Basilica-argentaria-1.jpg", size: [1100, 657] },
    ],
    read: "Basilica Argentaria",
  },
  "lm-0110": {
    facts: [
      "Romulus is said to have dug a round pit when he founded the city. Every settler threw in the first fruits of the year and a handful of earth from his old home.",
      "It may have been the same as the mundus, a pit that led to the world of the dead. Its lid was lifted on three days a year. On those days no battle was fought and no marriage made.",
    ],
    today: "The brick core, once covered with marble, just behind the arch of Severus.",
    stands: true,
    photos: [
      { file: "umbilicus.jpg", shows: "The core of the navel of the city.", by: "Karlheinz Meyer", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Umbilicus_urbis.JPG", size: [1100, 825] },
    ],
    read: "Umbilicus urbis Romae",
  },
  "lm-0111": {
    facts: [
      "Pompey restored it, and its bronze Hercules was by Myron, who also made the famous discus thrower.",
      "The architect Vitruvius names it as an example of the old Etruscan style. Such temples look low, broad and top-heavy, he says, and their columns stand so far apart that the beams must be of wood.",
    ],
    today: "Not found for certain. It was near the starting gates of the Circus Maximus.",
  },
  "lm-0112": {
    facts: [
      "Ops was plenty, the goddess of a good harvest. Caesar left 700 million sesterces of public money in her temple. After his death it was gone. Cicero never tired of asking Mark Antony where.",
    ],
    today: "Nothing has been found.",
  },
  "lm-0113": {
    facts: [
      "The hill was full, so Severus built his palace out into the air, on arches up to 30 m high.",
      "The emperor could look down into the Circus from his box while the races were on.",
      "Water for the baths came across the valley on the arches of the Aqua Claudia, which he had repaired in 201.",
    ],
    today: "The brick arches over the Circus Maximus are among the biggest ruins of the city. Of the rooms above them only little is left.",
    stands: true,
    photos: [
      { file: "domus-severiana.jpg", shows: "The arches that carried the palace.", by: "Daderot", licence: "CC0", source: "https://commons.wikimedia.org/wiki/File:Severan_Complex_-_Palatine_Hill_-_Rome,_Italy_-_DSC01471.jpg", size: [1100, 733] },
      { file: "domus-severiana-hall.jpg", shows: "Walls of the baths beside the palace.", by: "Daderot", licence: "CC0", source: "https://commons.wikimedia.org/wiki/File:Severan_Complex_-_Palatine_Hill_-_Rome,_Italy_-_DSC01469.jpg", size: [900, 524] },
    ],
    read: "Domus Severiana",
  },
  "lm-0115": "lm-0212",
  "lm-0116": {
    facts: [
      "Marcus Minucius Rufus built it from the booty of a war in Thrace, for which he held a triumph in 106 BC.",
      "In the first century BC wealthy citizens had such colonnades built in great numbers here, so that one could walk across the Field of Mars in the shade from end to end.",
    ],
    today: "The four temples of Largo Argentina may have stood in it. Scholars do not agree on where the old and the new Minucian portico were.",
  },
  "lm-0117": {
    facts: [
      "It had the widest roof that the Romans knew, on beams 100 feet long. One beam was left over and was shown to visitors as a wonder.",
      "Caligula put benches in it and held plays here when it was too hot in the theatre. In a great fire Claudius spent two nights in it, calling in helpers from all over the city, with baskets of money before him to pay them.",
      "Later the roof fell in. Nobody could build it again, says Cassius Dio.",
    ],
    today: "Pieces of wall lie under the houses beside Corso Vittorio Emanuele.",
    read: "Diribitorium",
  },
  "lm-0118": {
    facts: [
      "A war was declared here. A priest threw a spear over the small column in front into a piece of ground that counted as enemy land. A captured soldier is said to have been made to buy it, so that it would be foreign soil.",
      "In 82 BC Sulla spoke to the Senate in this temple while some thousands of prisoners were being killed near by. When the senators heard the screams, he told them to pay attention: only a few criminals were being punished.",
    ],
    today: "The core of the base, beside the three columns of the temple of Apollo.",
    stands: true,
    photos: [
      { file: "temple-of-bellona.jpg", shows: "The grass-covered core of the temple, with the theatre of Marcellus behind.", by: "Lalupa", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:S_Angelo_-_area_Teatro_di_Marcello,_Sosiano,_Bellona,_albergo_della_Catena_1280190.JPG", size: [1100, 825] },
    ],
    read: "Temple of Bellona, Rome",
  },
  "lm-0119": {
    facts: [
      "This bath and its name are made up for the game. But a late list counts 856 small baths in Rome besides the big ones, so there was one round almost every corner.",
      "Going in cost a quarter of an as, the smallest coin. Women often paid more.",
      "Seneca had rooms over a bath and complained in a letter: the groans of men lifting weights, the slap of the masseur, somebody who sings in the tub, and the hair plucker, who is only quiet when he makes his customers scream.",
    ],
    today: "Few small baths of Rome are left. Better ones can be seen in Ostia and Pompeii.",
    read: "Balneum",
  },
  "lm-0120": "lm-0119",
  "lm-0121": "lm-0119",
  "lm-0122": "lm-0119",
  "lm-0123": "lm-0119",
  "lm-0124": "lm-0119",
  "lm-0125": "lm-0119",
  "lm-0126": "lm-0119",
  "lm-0127": "lm-0119",
  "lm-0128": "lm-0119",
  "lm-0129": "lm-0119",
  "lm-0130": {
    like: "This house is made up for the game. The photo shows one like it in Pompeii, which the volcano buried in AD 79, some 130 years before the time of this game.",
    facts: [
      "It is built like those that have been found. The street door led through a dark passage to a court with light from above, and visitors could often look straight through from the street.",
      "Rents in Rome were shocking. Juvenal says that for the price of a dark hole for one year one could buy a good house with a garden in a small town.",
    ],
    today: "Houses of this kind are best seen in Pompeii and Herculaneum.",
    photos: [
      { file: "pompeii-atrium.jpg", shows: "The hall of the House of the Vettii in Pompeii, with the basin for the rain.", by: "Mary Harrsch", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Atrium_of_the_House_of_the_Vetti_facing_the_peristyle_Pompeii_Walk.jpg", size: [960, 516] },
    ],
    read: "Domus",
  },
  "lm-0131": {
    like: "This tavern is made up for the game. The photos show some in Pompeii, which the volcano buried in AD 79, some 130 years before the time of this game.",
    facts: [
      "There were hundreds of such places, since most flats had no kitchen and people ate out of need.",
      "The emperors distrusted such places. Tiberius forbade them to sell even pastry, Nero allowed only vegetables, and Vespasian only beans and peas. The bans were not much heeded.",
      "Dice for money was forbidden except at the Saturnalia, and everybody played.",
    ],
    today: "The best preserved ones are in Pompeii and Ostia, with their counters and with pictures of the food on the wall.",
    photos: [
      { file: "pompeii-thermopolium.jpg", shows: "The tavern of Vetutius Placidus in Pompeii. The holes in the counter are the mouths of jars.", by: "Mosborne01", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Pompeii_thermopolium_interior.jpg", size: [1100, 825] },
      { file: "pompeii-bar.jpg", shows: "The shrine behind the same counter, with Mercury, the god of trade, on the left and Bacchus, the god of wine, on the right.", by: "Daniele Florio from Rome, ITALY", licence: "CC BY 2.0", source: "https://commons.wikimedia.org/wiki/File:Ancient_Bar,_Pompeii.jpg", size: [900, 712] },
      { file: "pompeii-marble-counter.jpg", shows: "A counter in Pompeii covered with pieces of marble, across from the Forum Baths.", by: "Isaac Harjo of ProWalk Tours; Screen capture and additional editing by Mary Harrsch", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Thermopolium_(food_shop)_across_from_the_Forum_Baths_Pompeii_ProWalk_Tours.jpg", size: [900, 511] },
    ],
    read: "Popina",
  },
  "lm-0132": "lm-0131",
  "lm-0133": "lm-0131",
  "lm-0221": {
    like: "This house is made up for the game. No brothel in Rome has ever been located. The photos show the one in Pompeii that it follows, which the volcano buried in AD 79, some 130 years before the time of this game.",
    facts: [
      "A late list counts 45 or 46 brothels in the whole city, against 856 small baths. It names some on the Caelian, next to the Great Market. Other writers mention prostitutes in the Subura and under the arches of the Circus.",
      "Many of the people who worked in such houses were enslaved, and the owner took what they earned. Others were freed, or free and poor.",
      "Septimius Severus, the emperor at the time of this game, gave the city prefect the duty of protecting slaves from owners who made them work as prostitutes. How many it helped is not known.",
      "It was a legal trade, and it was taxed. Since Caligula each prostitute owed the state as much as one client paid.",
      "In Pompeii the rooms are small and have beds of masonry. More than 150 lines are scratched into the walls, many of them just names and greetings. Five are copied here, and a ship like the one somebody drew there.",
    ],
    today: "Nothing in Rome. The house in Pompeii still stands and can be visited. The erotic pictures over its doors are left out here.",
    photos: [
      { file: "lupanar-pompeii-corner.jpg", shows: "The brothel in Pompeii, at the meeting of two lanes, with its balcony along the upper floor.", by: "General Cucombre from New York, USA", licence: "CC BY 2.0", source: "https://commons.wikimedia.org/wiki/File:Pompei_5234.jpg", size: [1000, 666] },
      { file: "lupanar-pompeii.jpg", shows: "The same house from the other lane. The ground floor has only small openings high in the wall.", by: "Fer.filol", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:Pompeya_lupanar.jpg", size: [640, 960] },
    ],
    read: "Lupanar (Pompeii)",
  },
  "lm-0222": "lm-0221",
  "lm-0223": "lm-0221",
  "lm-0134": {
    facts: [
      "The blocks look unfinished on purpose. Claudius liked the rough look, and other buildings of his time have it too.",
      "Three emperors wrote on it. Claudius says that he brought the water in at his own cost. Vespasian says that he repaired it after it had lain broken for nine years. Ten years after that, Titus had to do it all again.",
      "In 1917 the ground sank under the railway near by, and a vaulted hall with white stucco pictures was found 9 m down. It probably served a secret circle of worshippers of the first century.",
    ],
    today: "It stands whole. Sixty years after the time of this game it was built into the new city wall as a gate. At the broken end one can see the two channels, one on top of the other.",
    stands: true,
    photos: [
      { file: "porta-maggiore.jpg", shows: "The double arch, with the tomb of the baker in front.", by: "Joris", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Porta_Maggiore_030106.JPG", size: [1100, 857] },
      { file: "porta-maggiore-channels.jpg", shows: "The two water channels at the broken end.", by: "Lalupa", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:Esquilino_-_Porta_Maggiore_-_condotte_1678.JPG", size: [900, 675] },
    ],
    read: "Porta Maggiore",
  },
  "lm-0135": {
    facts: [
      "This gate shows how a family was wiped out. On the reliefs of 204 one still sees Severus, Julia Domna and Caracalla, and empty places beside them. The guard commander Plautianus was taken off after his fall in 205, then his daughter Plautilla, who had been Caracalla's wife. Geta still stands here on the day of this game. He was cut away after his murder in 211.",
      "The bare patches are easy to see, and the text above was cut anew in places.",
      "Later people bored holes all over it. They had heard that a treasure was hidden inside.",
    ],
    today: "The gate stands beside the church of San Giorgio in Velabro, which was built against it. It lived through the car bomb of the mafia in 1993 that tore the porch of the church apart.",
    stands: true,
    photos: [
      { file: "arch-of-argentarii.jpg", shows: "The gate, with one side in the wall of the church.", by: "MM (Massimo Baldi)", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:RomaArcoArgentari.jpg", size: [904, 900] },
      { file: "arch-of-argentarii-severus.jpg", shows: "Severus and Julia Domna at a sacrifice. At the right Geta has been cut away.", by: "Diletta Menghinello", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Roma_-_Arco_degli_Argentari_-_Lato_destro.jpg", size: [675, 900] },
    ],
    read: "Arcus Argentariorum",
  },
  "lm-0136": {
    facts: [
      "\"This is the tomb of Marcus Vergilius Eurysaces, baker, contractor. It is plain to see,\" says the text on it. He was probably a freed slave who had grown rich on bread for the state.",
      "His wife Atistia was buried here too. Her stone says that her remains are in this breadbasket, and an urn in the shape of one was found.",
    ],
    today: "Three sides of it. A tower of the late city wall was built right over it, and it was forgotten until Pope Gregory XVI had the tower taken down in 1838.",
    stands: true,
    photos: [
      { file: "tomb-of-eurysaces.jpg", shows: "The tomb in front of the Porta Maggiore.", by: "Livioandronico2013", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Tomb_of_Eurysaces_the_Baker.jpg", size: [674, 900] },
      { file: "tomb-of-eurysaces-frieze.jpg", shows: "The work of the bakery, from the grain to the loaves.", by: "Livioandronico2013", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Tomb_of_Eurysaces_the_Baker_-_details.jpg", size: [900, 437] },
      { file: "tomb-of-eurysaces-atistia.jpg", shows: "The stone of Atistia: \"Atistia was my wife, the best of women.\"", by: "Unknown artist", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:Funeral_stele_Atistia_Terme.jpg", size: [900, 523] },
    ],
    read: "Tomb of Eurysaces the Baker",
  },
  "lm-0137": {
    facts: [
      "Few tombs were allowed inside or beside the walls. This one stood just outside the gate, on the best spot of the road to the north. The text says that the Senate and the people gave the ground to Bibulus and his descendants.",
      "We do not know what he did to earn it. Nothing else about him has come down to us.",
      "The poet Petrarch is said to have sat by it when he wrote about the vanity of fame.",
    ],
    today: "One side with four pilasters and the text stands beside the steps of the Victor Emmanuel monument, a good way below the street.",
    stands: true,
    photos: [
      { file: "tomb-of-bibulus.jpg", shows: "The front of the tomb below the Victor Emmanuel monument.", by: "Hugo DK", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Vittoriano_Graf_van_Bibulus.jpg", size: [1100, 825] },
      { file: "tomb-of-bibulus-text.jpg", shows: "The text on the base.", by: "Lalupa", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Campitelli_-_Tomba_di_Publicio_Bibulo_sotto_il_Vittoriano_-_iscrizione_1010185-6.JPG", size: [900, 442] },
    ],
  },
  "lm-0138": {
    facts: [
      "Shops at the street, the best flats just above them, and ever smaller and darker rooms further up. In a Roman block of flats the poor lived at the top, with the most stairs, no water and the longest way out in a fire.",
      "Late lists count some 44,000 to 46,000 insulae in Rome, against about 1,800 private houses. What they counted is not certain. It may be flats rather than whole blocks.",
    ],
    today: "The lower floors of one of the two houses, at the foot of the steps to Santa Maria in Aracoeli. A church had been built into it, and that saved it. The street level of the time is far below the pavement.",
    stands: true,
    photos: [
      { file: "insula-ara-coeli.jpg", shows: "The house below the Capitol.", by: "Chabe01", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Insula_Ara_Coeli_-_Rome_(IT62)_-_2021-08-27_-_2.jpg", size: [1100, 825] },
      { file: "insula-ara-coeli-front.jpg", shows: "The front, with the shops at the bottom.", by: "Chabe01", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Insula_Ara_Coeli_-_Rome_(IT62)_-_2021-08-27_-_1.jpg", size: [900, 675] },
    ],
    read: "Insula dell'Ara Coeli",
  },
  "lm-0139": {
    facts: [
      "It was six hundred years old when Augustus brought it to Rome. The ship that had carried another of his obelisks was put on show in a harbour.",
      "Pliny writes that it had been telling the time wrongly for some thirty years. He wonders whether the sun had changed its course, or the earth had moved, or the weight had sunk into the soft ground.",
      "In 1979 a piece of the noon line with bronze letters was found 8 m below a cellar near by. It bears Greek names of the signs of the zodiac.",
    ],
    today: "The obelisk stands in front of the Italian parliament. It had lain broken in the ground for centuries. In 1792 it was set up again, and mended with granite from the column of Antoninus Pius.",
    stands: true,
    photos: [
      { file: "obelisk-of-augustus.jpg", shows: "The obelisk in Piazza di Montecitorio.", by: "Gary Todd from Xinzheng, China", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:Egyptian_Obelisk_Solare,_Psammeticus_II,_Heliopolis,_Taken_by_Augustus_in_10_BC_(48424248527).jpg", size: [600, 900] },
      { file: "noon-line.jpg", shows: "Part of the noon line, under water in a cellar.", by: "Lalupa", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Colonna_-_meridiana_sotto_Campo_Marzio_48_1050300.JPG", size: [675, 900] },
    ],
    read: "Obelisk of Montecitorio",
  },
  "lm-0140": {
    facts: [
      "The text on the shaft was in Greek and came from the quarry in Egypt: it gives the ninth year of Trajan. So the stone had lain ready for more than fifty years.",
      "The column stuck out of the ground until 1703. An attempt to lift it out did not end well, and in 1759 it was badly damaged in a fire. Its granite was used to mend obelisks.",
      "On two sides of the base cavalry ride in a ring round foot soldiers, the last honour at the emperor's pyre. All riders were cut nearly free from the stone.",
    ],
    today: "Only the base, a single block of white marble. It stands in the Vatican, in front of the entrance to the picture gallery.",
    stands: true,
    photos: [
      { file: "column-of-antoninus.jpg", shows: "A winged spirit carries Antoninus and Faustina up to heaven.", by: "Lalupa", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Musei_vaticani_-_base_colonna_antonina_01106.JPG", size: [1100, 825] },
      { file: "column-of-antoninus-riders.jpg", shows: "The parade round the pyre.", by: "Sailko", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Base_della_colonna_antonina,_decursio_sx_02.JPG", size: [900, 671] },
    ],
    read: "Column of Antoninus Pius",
  },
  "lm-0141": {
    facts: [
      "Agrippa had won the sea battles for Augustus, at Naulochus and at Actium, and this was his thanks to the god of the sea. He hung a picture of the Argonauts in it.",
      "It burned in 80, with much of the Field of Mars, and Hadrian built it again behind his Pantheon.",
    ],
    today: "The back wall of the Pantheon hides behind it: a high brick wall with niches, one column and pieces of a marble frieze with dolphins and tridents, in Via della Palombella.",
    stands: true,
    photos: [
      { file: "basilica-of-neptune.jpg", shows: "The wall behind the Pantheon.", by: "Falk2", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:L06_987_Pantheon,_S%C3%BCdwand,_Via_della_Palombella.jpg", size: [1100, 764] },
    ],
    read: "Basilica of Neptune",
  },
  "lm-0142": {
    facts: [
      "In AD 19 there was a scandal. A knight bribed the priests and spent a night with a noble lady, who believed that he was the god Anubis. Tiberius had the temple torn down and the statue of Isis thrown in the Tiber. The priests were crucified. So Josephus tells it.",
      "In AD 69 the young Domitian got away from his enemies in the clothes of a worshipper of Isis. Later, as emperor, he rebuilt the temple in splendour.",
    ],
    today: "No walls to be seen, but its treasures are all over Rome. One small obelisk stands before the Pantheon and another on Bernini's elephant. The statue of the Nile is in the Vatican and that of the Tiber in Paris. A marble foot gave a street its name, Via del Piè di Marmo.",
    photos: [
      { file: "iseum-elephant.jpg", shows: "An obelisk from the temple, on Bernini's elephant of 1667.", by: "Merulana", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Obelisco_della_Minerva_(Roma).jpg", size: [404, 900] },
      { file: "iseum-pantheon.jpg", shows: "Another one, in front of the Pantheon.", by: "Rabax63", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Macuteo_Obelisk_Rom.jpg", size: [600, 900] },
      { file: "iseum-tiber.jpg", shows: "The Tiber with the wolf and the twins, from the temple, now in the Louvre.", by: "Tangopaso", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:Sculpture_of_Tiber_river_(Louvre).jpg", size: [900, 675] },
    ],
    read: "Temple of Isis and Serapis",
  },
  "lm-0143": {
    facts: [
      "We know this place almost only from the marble plan. It shows the gate, the two small temples and the rows of trees.",
      "In 153 a burial club met here in the temple of Titus and wrote down its rules. On the birthday of the emperor each member got money, bread and wine, the chairman most of all.",
    ],
    today: "Nothing can be seen. It lies under the Palazzo Altieri and the houses by the church of the Gesù.",
  },
  "lm-0144": {
    facts: [
      "On 13 August slaves had a day off, since the temple was a refuge for runaway slaves. Roman women washed their hair on that day with special care.",
      "In 121 BC Gaius Gracchus fled here from his enemies. He knelt and prayed that the ungrateful people should never be free, and then ran on to his death.",
      "Its laws were cut on a bronze pillar in old Greek letters. They were copied for temples all over the empire.",
    ],
    today: "Nothing is visible. The marble plan shows the temple with two rows of columns.",
    read: "Temple of Diana (Rome)",
  },
  "lm-0145": {
    facts: [
      "In 207 BC the Senate gave this temple to the writers and actors as their meeting place, in honour of Livius Andronicus, who had put the Odyssey into Latin.",
      "On 19 March the guilds kept Minerva's feast: weavers, dyers, shoemakers, doctors and teachers. The children had no school, and brought the teacher his fee.",
    ],
    today: "Nothing is visible. The marble plan names it beside the temple of Diana.",
  },
  "lm-0146": {
    facts: [
      "Sura was so close to Trajan that people whispered he was planning to kill him. Trajan went to his house for dinner without a guard, let Sura's doctor treat his eyes and Sura's barber shave him. If he had wanted to kill me, he said the next day, he would have done it then.",
    ],
    today: "Some walls near the church of Santa Prisca. The plan is known from the marble plan of the city.",
  },
  "lm-0147": {
    facts: [
      "Fulvius Nobilior took the poet Ennius along to his war in Greece, so that somebody could sing of it. He brought home statues of all nine Muses and gave them to Hercules, who was not known for his love of the arts until then.",
      "The temple also held a calendar with explanations, one of the oldest of its kind.",
    ],
    today: "Nothing can be seen. The marble plan shows it beside the Portico of Octavia.",
  },
  "lm-0148": {
    facts: [
      "Martial knew a man named Selius who hated to eat at home. Every afternoon he ran from one colonnade to the next, this one too, looking for somebody who would ask him to dinner.",
      "In 247, while Rome was keeping its thousandth birthday or shortly before, it burned together with the theatre of Pompey.",
    ],
    today: "Little is left. It lay along the north side of Pompey's garden, where Corso Vittorio Emanuele runs now.",
  },
  "lm-0149": {
    facts: [
      "Next to these stores rises a hill made of nothing but broken oil jars, Monte Testaccio. It is 35 m high and may hold the remains of 50 million of them.",
      "The jars could not be used again, since the oil turned rancid in the clay. So they were smashed and neatly stacked, with lime against the smell.",
      "Many carry notes in ink: weight, shipper, date, and the name of the man who checked them. Several from the reign of Severus have been read. They are the bookkeeping of the empire.",
    ],
    today: "The stores were cleared away for the new quarter Testaccio after 1880. The hill is still there. Its sides are cool, so wine cellars were dug into it, and today there are bars and restaurants.",
    photos: [
      { file: "monte-testaccio.jpg", shows: "The hill of broken jars.", by: "Lalupa", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:Testaccio_monte_dei_cocci_051204-12-13.JPG", size: [1100, 370] },
      { file: "monte-testaccio-layers.jpg", shows: "The jars lie in terraces, one on top of the other.", by: "Lalupa", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:Testaccio_monte_dei_cocci_a_via_Galvani_051204-02.JPG", size: [900, 509] },
    ],
    read: "Monte Testaccio",
  },
  "lm-0150": {
    facts: [
      "The Lollii had grown rich in the provinces. Lollia Paulina, who was for a short time the wife of Caligula, came to an ordinary dinner in emeralds and pearls worth 40 million sesterces. She had the receipts with her, says Pliny.",
    ],
    today: "Nothing can be seen. Its plan is on a piece of the marble plan.",
  },
  "lm-0151": {
    facts: [
      "Hadrian loved everything Greek, and people called him the little Greek. He named his school after Athens.",
      "Here poets read and teachers of rhetoric held their show speeches. In late antiquity metal was melted down in the halls, and in the ninth century the vault of one came down in an earthquake.",
    ],
    today: "The halls were found in 2009, when a shaft was dug for the new underground line. They lie in the middle of the traffic at Piazza Venezia, beside the church of Santa Maria di Loreto.",
    stands: true,
    read: "Athenaeum (ancient Rome)",
  },
  "lm-0152": {
    facts: [
      "Under these temples lies the oldest one found in Rome so far, from the early sixth century BC, the time of the kings. Clay figures of Hercules and Minerva stood on its roof.",
      "In the temple of Fortune was a wooden statue wrapped in two togas. Nobody was allowed to look under them. When the temple burned down in 213 BC, the statue was unhurt.",
      "On 11 June mothers came to Mater Matuta and prayed for their sisters' children before their own.",
    ],
    today: "The platform with the two temples and their altars lies behind a fence beside the church of Sant'Omobono, below the Capitol.",
    stands: true,
    read: "Sant'Omobono",
  },
  "lm-0153": {
    facts: [
      "The scale is hard to believe. One corner block of the gable, now in the garden of the Palazzo Colonna, weighs about 100 tons, as much as a blue whale.",
      "A high piece of the back wall stood until about 1630. People called it Nero's tower and told that he had watched the fire of Rome from it, though it was built 150 years after him.",
    ],
    today: "Pieces of the gable in the Colonna garden and parts of the great stairs. The temple is a little younger than the day of this game, or was just being built.",
    stands: true,
    read: "Temple of Serapis (Quirinal Hill)",
  },
  "lm-0154": {
    facts: [
      "Claudius was in Britain for only sixteen days, but he brought elephants. For a man whom nobody had taken for a soldier it was the great moment of his life. He called his son Britannicus.",
      "The text on the arch says that eleven kings gave themselves up to him without any loss.",
    ],
    today: "Nothing stands. Pieces of the inscription are in the Capitoline Museums. The arch crossed the Via del Corso, near Piazza Sciarra.",
    read: "Arch of Claudius (British victory)",
  },
  "lm-0155": {
    facts: [
      "No other Roman is known to have built such a temple for his mother-in-law. Hadrian also spoke at her funeral, and part of the speech has come down to us: he praises her beauty, her patience and her kindness.",
    ],
    today: "The stump of one huge column of green marble in the lane Vicolo della Spada d'Orlando, near the Pantheon. Legend says that the crack in it comes from the sword of the knight Roland.",
    stands: true,
    read: "Temple of Matidia",
  },
  "lm-0156": {
    facts: [
      "Every four years poets competed here in Greek and Latin for a wreath of oak leaves. In 94 a boy of eleven, Quintus Sulpicius Maximus, made up 43 Greek verses on the spot. He died soon after, \"from too much study\", and his parents had the poem cut on his gravestone.",
    ],
    today: "The front of the Palazzo Massimo on Corso Vittorio Emanuele follows the curve of the seats. One column of the stage stands on the little square behind it.",
    stands: true,
    read: "Odeon of Domitian",
  },
  "lm-0157": {
    facts: [
      "Real battles at sea were played again here, with ships and condemned men. Salamis was a favourite, Athenians against Persians.",
      "At such a show on a lake in 52 the men greeted Claudius with: those who are about to die salute you. It is the only time that these words are reported.",
    ],
    today: "Nothing can be seen. Walls were found in the eighteenth century north-west of Castel Sant'Angelo.",
  },
  "lm-0158": {
    facts: [
      "A pope of the seventh century took its marble to pave the court in front of old Saint Peter's.",
      "Christian legend put the death of Saint Peter between two such pyramids. So artists drew this one beside his cross, for instance on the bronze doors of Saint Peter's of 1445.",
    ],
    today: "Pope Alexander VI had it pulled down in 1499 for a new street to the Vatican. The foundations were seen again in 1948, under Via della Conciliazione.",
    read: "Meta Romuli",
  },
  "lm-0159": {
    facts: [
      "In a plague the Romans sent to Greece for the god of healing. His snake came aboard by itself, says the legend, and when the ship reached Rome it swam to this island. So the island itself was given the shape of a ship.",
      "Some masters left sick slaves here to save the cost of a doctor. The emperor Claudius made a law: whoever got well again was free.",
      "There has been a hospital on the island since 1585, and it is still at work. So the sick have been coming here for more than two thousand years.",
    ],
    today: "A piece of the stone ship on the downstream side, with the staff and snake of the god. The church of San Bartolomeo stands where the temple was, and its well is said to go back to the holy spring.",
    stands: true,
    photos: [
      { file: "tiber-island.jpg", shows: "The island from the downstream end.", by: "Deensel", licence: "CC BY 2.0", source: "https://commons.wikimedia.org/wiki/File:Isola_Tiberina,_Rome_(24824736817).jpg", size: [1100, 767] },
      { file: "tiber-island-snake.jpg", shows: "The staff with the snake on the stone ship. It is very worn.", by: "Joris", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Carving_of_the_snake_-_Prow_of_Tiber_Island.JPG", size: [675, 900] },
    ],
    read: "Tiber Island",
  },
  "lm-0160": {
    facts: [
      "The church near by is called Santa Maria sopra Minerva, Mary over Minerva. But it stands on ground of the temple of Isis. The Middle Ages had mixed up the goddesses.",
      "The round temple itself was still drawn around 1600, half buried in the ground.",
    ],
    today: "Nothing can be seen.",
  },
  "lm-0161": {
    facts: [
      "All roads lead to Rome, and people like to say that this is where they end. In fact the miles on the milestones were counted from the gates of the city.",
      "On 15 January 69 Otho met 23 soldiers at this column. They called him emperor, carried him off in a chair, and by the evening Galba was dead.",
    ],
    today: "A carved piece of marble near the temple of Saturn is labelled as the milestone. That is doubted.",
    read: "Milliarium Aureum",
  },
  "lm-0162": {
    facts: [
      "All Rome was in love with Germanicus. When the news of his death came, people threw stones at the temples and put their house gods out into the street. Many thought that he had been poisoned, and that Tiberius knew of it.",
      "We know what the arch looked like because the Senate's decree was found, on a bronze tablet in Spain in 1982.",
    ],
    today: "Nothing stands. It was at the entrance of the Circus Flaminius, near the Portico of Octavia.",
  },
  "lm-0163": "lm-0027",
  "lm-0164": {
    facts: [
      "Hirtius was a friend of good food. Cicero wrote that he gave Hirtius lessons in speaking and got lessons in dining in return.",
      "Both consuls of the year died in the same war, within days. That left the nineteen-year-old Octavian with their armies. Some said at once that he had helped things along.",
    ],
    today: "Walls and boundary stones of the grave of Hirtius were found in 1938 under the Palazzo della Cancelleria. They stand in ground water in the cellar.",
    stands: true,
    read: "Aulus Hirtius",
  },
  "lm-0165": {
    facts: [
      "His doctor Glyco was locked up afterwards, because people said that he had put poison into the wound. Marcus Brutus, who had killed Caesar the year before, wrote to Cicero to get him out. Glyco was an honest man, he said, and nobody had lost more by the death of Pansa.",
      "Pansa had been a loyal officer of Caesar. As consul he marched against Mark Antony with four legions of new recruits, and was hit by a spear in the first battle, near Modena.",
    ],
    today: "Only the stone with his name, which was found under Corso Vittorio Emanuele.",
    read: "Gaius Vibius Pansa Caetronianus",
  },
  "lm-0166": {
    facts: [
      "Galba was consul in 108 or in 144 BC. Both men had the same name, and scholars do not agree which one lay here.",
      "The family was old and very rich. Its last great son became emperor at seventy and was murdered after seven months.",
    ],
    today: "It was found in 1885 when the quarter Testaccio was built, and taken down. It now stands on the Caelian hill, in the archaeological park.",
    stands: true,
    photos: [
      { file: "tomb-of-galba.jpg", shows: "The tomb with the bundles of rods, the sign of a consul.", by: "Torquatus", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Tomb_of_Servius_Sulpicius_Galba,_Rome_3.jpg", size: [1100, 825] },
    ],
  },
  "lm-0167": {
    facts: [
      "Most Roman families burned their dead. The Scipios kept to the old way and laid them in stone chests.",
      "Barbatus, the first of them, has his praise in verse on the chest: a brave and wise man, whose looks were equal to his courage. One and a half lines before it were scratched out in antiquity, and nobody knows why.",
      "The most famous of them is missing. Scipio Africanus, who beat Hannibal, fell out with Rome and was buried at his country house.",
    ],
    today: "The passages in the rock can be visited, on the Via di Porta San Sebastiano. The chest there is a copy. The old one is in the Vatican.",
    stands: true,
    read: "Tomb of the Scipios",
  },
  "lm-0168": {
    facts: [
      "In Rome the Egyptian gods had their feasts too. On 5 March a ship was launched for Isis to open the sailing season, and in autumn her people wept for the dead Osiris and rejoiced when he was found.",
      "Nobody quite knows how old this sanctuary is. The Metelli, a great family of the Republic, may have founded the first one.",
    ],
    today: "A few walls and vaults of the terraces between the Colosseum and Via Merulana. Many Egyptian statues have been found around it.",
    stands: true,
  },
  "lm-0169": {
    facts: [
      "Everything was sold in a macellum, but above all fish and meat. A big mullet could cost as much as a slave. Tiberius once sent such a fish to market to see who would be foolish enough to buy it.",
    ],
    today: "The place outside the Esquiline Gate is known. Walls found there in the nineteenth century are thought to belong to it.",
  },
  "lm-0170": {
    facts: [
      "The staff put up stones on 28 January 115 that name all the jobs: those who cut the dies, those who set the blank, those who struck with the hammer. Nearly all of them were freed slaves or slaves of the emperor.",
      "Sixty years after the time of this game the mint workers rose against Aurelian, who had caught them cheating. It is said that 7,000 soldiers died in putting them down.",
    ],
    today: "Great walls of tufa under the church of San Clemente, most probably of the mint.",
    stands: true,
    read: "San Clemente, Rome",
  },
  "lm-0171": {
    facts: [
      "In this place one can go down through three ages. On top is a church of about 1100, below it a church of the fourth century, and under that the house and the cave of Mithras.",
      "Father Mullooly, an Irish prior, began to dig in 1857 and found one after the other.",
      "The followers of Mithras were men only, and many were soldiers or customs men. They rose through seven grades, from Raven to Father. What they believed we can mostly only guess from pictures.",
    ],
    today: "The cave, the house and an alley between them are open to visitors. One can hear water running behind the wall. It is an old underground stream.",
    stands: true,
    photos: [
      { file: "mithraeum-san-clemente.jpg", shows: "The cave with its couches and the altar.", by: "Ice Boy Tell", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Mithraeum_San_Clemente_Rom.JPG", size: [1100, 730] },
      { file: "san-clemente-lower.jpg", shows: "The church of the fourth century, one floor above the cave.", by: "Palickap", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Roma,_Basilica_di_San_Clemente,_chiesa_inferiore_(1).jpg", size: [900, 675] },
    ],
    read: "San Clemente, Rome",
  },
  "lm-0172": {
    facts: [
      "Fifty years after the time of this game the flats and shops were made into one rich house with painted rooms.",
      "Legend has it that two court officials, John and Paul, were killed in it for their faith under the emperor Julian and buried on the spot. A church was built on top around 400.",
      "The house was found in 1887, when a monk looked for the graves of the two saints.",
    ],
    today: "More than twenty rooms under the church of Santi Giovanni e Paolo, some with their paintings. The front of the block of flats is the side wall of the church to this day.",
    stands: true,
    photos: [
      { file: "clivus-scauri.jpg", shows: "The street front on the Clivo di Scauro, now the wall of the church.", by: "Lalupa", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:Celio_-_Clivo_di_Scauro_-_la_casa_romana_ingresso_1765.JPG", size: [675, 900] },
    ],
    read: "Santi Giovanni e Paolo al Celio",
  },
  "lm-0173": {
    facts: [
      "Severus began this palace, and his successors finished it. Beside it they built a small amphitheatre and a racecourse of their own.",
      "In the fourth century Helena lived here, the mother of Constantine. She is said to have brought pieces of the cross and earth from Jerusalem, and her hall became the church of Santa Croce in Gerusalemme.",
    ],
    today: "The hall in the church, a high ruined apse beside it, and the small amphitheatre, which was later built into the city wall.",
    stands: true,
    read: "Santa Croce in Gerusalemme",
  },
  "lm-0174": {
    facts: [
      "Women were not allowed at the sacrifice, and dogs were kept away. It is said that flies did not come either.",
      "Two families had looked after the altar since the beginning. In 312 BC one of them taught the rites to slaves of the state for money. All its men are said to have died within a year, and the censor who had arranged it went blind.",
    ],
    today: "A great block of tufa under the church of Santa Maria in Cosmedin, most probably the altar's base. In the porch of the church is the Mouth of Truth, an old drain cover or fountain that bites off the hands of liars.",
    stands: true,
    read: "Great Altar of Hercules",
  },
  "lm-0175": {
    facts: [
      "On the walls one reads painted verses of the cult, which are found nowhere else. One line has been read as: you saved us by the shedding of the eternal blood. Newer work doubts that reading.",
      "Somebody scratched the day of his birth into the plaster, 20 November 202. He probably meant the day on which he was taken into the cult, eight years before the day of this game.",
      "Around 400 Christians broke in with axes, smashed the pictures and filled the cave with rubble. The church was built on top.",
    ],
    today: "The cave of Mithras with its benches is under the church of Santa Prisca on the Aventine. It can be visited by appointment.",
    stands: true,
    photos: [
      { file: "mithraeum-santa-prisca.jpg", shows: "The cave with its two benches, and the god at the far end.", by: "Desyman", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Santa_Prisca_Mithraeum.jpg", size: [1100, 660] },
    ],
    read: "Santa Prisca, Rome",
  },
  "lm-0176": {
    facts: [
      "Two years after the day of this game Caracalla sent soldiers to kill Cilo, who had tried to make peace between him and his brother. They dragged him from his bath through the streets in his shirt and slippers. The people and the city guards were so angry that Caracalla ran out, threw his own cloak over him and had the soldiers punished instead.",
    ],
    today: "Walls of the house are part of the church of Santa Balbina and stand below it.",
    stands: true,
    read: "Lucius Fabius Cilo",
  },
  "lm-0177": {
    facts: [
      "Caesar had banned carts from the streets by day. So Rome was loud at night: Juvenal says that the sick died of lack of sleep.",
      "Travellers hired a carriage at the gate. Couriers of the emperor made some 75 km a day, with fresh horses at every stop.",
    ],
    today: "Nothing is left. A piece of the marble plan shows the name and the outline.",
  },
  "lm-0178": {
    facts: [
      "The gardens of the poor were a few pots on a window sill. Everything else came in from the farms round the city, before dawn, on donkeys and on people's backs.",
      "Cabbage was Cato's answer to everything. He recommends it raw, boiled and with vinegar, against drinking too much, stomach trouble and wounds.",
    ],
    today: "Nothing is left. The marble plan shows the place and its name, near the later Baths of Caracalla.",
  },
  "lm-0179": {
    facts: [
      "Nobody in Cicero's day still knew who Furrina was. She had a priest and a feast on 25 July, but her name was all that was left.",
      "In 1908 a bronze figure was found here under an altar, wrapped seven times by a snake, with hen's eggs between the coils. It had been buried like a dead god who will rise again. That was in a later temple on the same spot.",
    ],
    today: "Low walls in the garden of Villa Sciarra on the Janiculum.",
    stands: true,
  },
  "lm-0180": {
    facts: [
      "The scratched notes give names, thanks and complaints, from the years 215 to 245. Many mention the sebaciaria, a duty that lasted a month and had to do with tallow, perhaps for the night lights. One man writes: I am tired, relieve me.",
      "A fire in Rome was a daily thing. Crassus had once grown rich by turning up at fires and buying the burning house cheaply.",
    ],
    today: "The rooms were found in 1866, 8 m below a street in Trastevere. They are rarely open. Most of the plaster with its writing has since been lost.",
    stands: true,
    read: "Vigiles",
  },
  "lm-0181": {
    facts: [
      "Augustus founded the fire brigade in AD 6, with 7,000 men in the end. They were freed slaves, and after six years, later three, they became full citizens.",
      "They could enter any house at night and check that there was water in the bucket. People who were careless with fire were beaten.",
      "Pumps with two pistons, hooks, axes, wet blankets and vinegar were their tools. Often the only help was to pull down the houses next to the fire.",
    ],
    today: "Walls of the main station lie under the palaces near the church of Santi Apostoli. The one on the Aventine was near San Saba.",
    read: "Vigiles",
  },
  "lm-0182": "lm-0181",
  "lm-0183": {
    facts: [
      "The bases of two statues found here name every man of the cohort, almost a thousand of them, for the years 205 and 210. The second is of the very year of this game. No other unit of Rome has left us such a list.",
    ],
    today: "The bases were found in 1820 in the park of the Villa Celimontana. Of the station nothing can be seen.",
    read: "Vigiles",
  },
  "lm-0184": {
    facts: [
      "Livy says that the temple was paid for with fines. Cato's little shrine beside it was built after he had come home from Spain, and proud of having taken more towns than he had spent days there.",
    ],
    today: "The bases of the big temple and the small shrine lie between the temple of the Great Mother and the House of Livia.",
    stands: true,
    read: "Temple of Victory",
  },
  "lm-0185": "lm-0184",
  "lm-0186": {
    facts: [
      "Augustus lived a few steps away, and hardly by chance. He would have liked to be a second Romulus.",
      "The hut burned down several times. Once a crow had dropped a burning piece of meat from an altar on the roof, says Cassius Dio.",
      "In 1948 the floors and post holes of real huts were found at this place. They are of the eighth century BC, just the time in which legend puts the founding of the city.",
    ],
    today: "The holes cut in the rock for the posts of three huts, under a roof on the south-west corner of the Palatine.",
    stands: true,
    photos: [
      { file: "huts-palatine.jpg", shows: "The rock floor with the holes for the posts of the huts.", by: "Sailko", licence: "CC BY 3.0", source: "https://commons.wikimedia.org/wiki/File:Veduta_degli_scavi_coi_fori_neolitici_di_capanne_sul_palatino,_01.jpg", size: [1100, 733] },
    ],
    read: "Casa Romuli",
  },
  "lm-0187": {
    facts: [
      "Augustus slept in the same small bedroom for forty years, writes Suetonius, and his furniture would hardly have been good enough for a private man.",
      "A lead pipe found in this house has the name Iulia Augusta on it. That is what Livia was called after his death, and so the house is taken to be hers.",
      "On one wall Mercury comes to free Io from her guard Argus. On another a yellow frieze shows life in Egypt, with camels.",
    ],
    today: "The house was dug out in 1869. The painted rooms are open to visitors on some days.",
    stands: true,
    photos: [
      { file: "house-of-livia.jpg", shows: "The painted rooms at the court.", by: "Carole Raddato from FRANKFURT, Germany", licence: "CC BY-SA 2.0", source: "https://commons.wikimedia.org/wiki/File:House_of_Livia,_Palatine_Hill,_Rome_(21032831286).jpg", size: [1100, 730] },
      { file: "house-of-livia-garlands.jpg", shows: "Painted columns and garlands of fruit.", by: "Torquatus", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:House_of_Livia_(domus_Liviae)_festoons_1.jpg", size: [675, 900] },
    ],
    read: "House of Augustus",
  },
  "lm-0188": {
    facts: [
      "The first sundial of Rome stood here from 293 BC. In front grew two myrtles, one for the nobles and one for the common people. While the Senate was strong, the nobles' tree flourished, says Pliny. Then it withered, and the other one grew.",
      "Romulus had vanished in a storm. A man named Julius Proculus swore that he had met him, larger than life, and that he was now the god Quirinus.",
    ],
    today: "Nothing can be seen. The temple probably lies under the gardens of the Quirinal palace, where the president of Italy lives.",
    read: "Temple of Quirinus",
  },
  "lm-0189": {
    facts: [
      "After Domitian had been murdered the Senate wanted him forgotten. His old nurse Phyllis burned the body in her garden, brought the ashes here in secret and mixed them with those of his niece Julia, whom she had also brought up. So nobody could sort him out.",
    ],
    today: "Nothing stands. Fine pieces of marble relief, found near the Baths of Diocletian, probably come from it.",
    read: "Temple of the gens Flavia",
  },
  "lm-0190": {
    facts: [
      "Marcus wrote down his thoughts in his tent on the Danube, in Greek and for himself alone: do every act as if it were your last. We still read them.",
      "He was a god now, and every house was expected to have his picture. His son Commodus played gladiator.",
    ],
    today: "Nothing can be seen. The temple must have stood west of the column, where the Palazzo Wedekind is now.",
  },
  "lm-0191": {
    facts: [
      "When Veii had fallen, young Romans in white came into the temple of Juno to fetch her. One asked, half as a joke: Juno, do you want to go to Rome? The others swore that the statue had nodded.",
      "In that way Rome took over the gods of its enemies. It invited them over with the promise of a better temple.",
    ],
    today: "Nothing stands. Two inscriptions found near Santa Sabina name the goddess.",
    read: "Temple of Juno Regina (Aventine)",
  },
  "lm-0192": {
    facts: [
      "Agrippa had collected distances from all over the empire. The map was put up here for everyone to see, and the later road maps probably go back to it.",
      "Martial lived near by and could see the laurels from his window, three floors up.",
    ],
    today: "Nothing can be seen. It lay along the Via del Corso, near the Galleria Sordi.",
    read: "Porticus Vipsania",
  },
  "lm-0193": {
    facts: [
      "Rome was mad about colours. At the funeral of a driver of the Reds a fan threw himself on the fire. Lead tablets with curses have been found: bind the horses of the Greens, break their drivers.",
      "Caligula often dined in the stable of the Greens. For his horse Incitatus he had a marble stall and an ivory manger, and he is said to have thought of making him consul.",
    ],
    today: "Nothing can be seen. The stables lay in the area of the Palazzo Farnese and the Cancelleria. Mosaics with drivers were found there.",
    read: "Chariot racing",
  },
  "lm-0194": {
    facts: [
      "Severus held the great games of the age here in 204, six years before the day of this game. Heralds had called the people to a feast that nobody alive had seen or would see again.",
      "In 1890 the marble pillars with the minutes of these games were found. For the year 17 BC one reads: the hymn was written by Quintus Horatius Flaccus. So Horace is named by the state itself.",
    ],
    today: "The site lies under the end of Corso Vittorio Emanuele. The pillars are in the museum at the Baths of Diocletian.",
    read: "Tarentum (Campus Martius)",
  },
  "lm-0195": {
    facts: [
      "Many gravestones of these riders have been found, with man, horse and groom on them. They tell where the men came from: the lower Rhine above all, from the people of the Batavians, who could swim rivers in full armour.",
    ],
    today: "Part of the camp was found in the 1880s in Via Tasso, near the Lateran.",
    read: "Equites singulares Augusti",
  },
  "lm-0196": {
    facts: [
      "In the mosaic at the door an eye is pierced by a spear, and birds and beasts attack it. Beside it is written: to those who enter here, may the gods be kind.",
      "On 22 March a pine tree was cut, wrapped in wool like a dead man and carried through the city for Attis. Two days later his priests cut their own arms till they bled.",
    ],
    today: "The rooms were found in 1889 under the old military hospital on the Caelian. The mosaic is in a museum.",
    read: "Basilica Hilariana",
  },
  "lm-0197": {
    facts: [
      "This god came from Doliche, a small town in the south-east of today's Turkey. Soldiers carried him as far as Britain. After his town had been sacked by the Persians in the 250s, his cult faded out almost at once.",
    ],
    today: "The building was found in 1935 near Santa Sabina. Its statues and inscriptions are in the Capitoline Museums.",
    read: "Jupiter Dolichenus",
  },
  "lm-0198": {
    facts: [
      "Rome drank a lot, perhaps a quarter of a litre a day for each person or a good deal more. The wine was mixed with water, and drinking it neat was for barbarians.",
    ],
    today: "The cellars were found in 1878 when the banks of the Tiber were built, and were destroyed. A villa with wonderful paintings came to light beside them. These can be seen in the Palazzo Massimo.",
  },
  "lm-0199": {
    facts: [
      "In his dream Severus saw the horse of Pertinax run down the Sacred Way. It threw Pertinax off, but let Severus mount and carried him to the middle of the Forum, where all the people cheered. Herodian says that the big bronze horse was set up on that very spot.",
    ],
    today: "Nothing is left for certain. Several bases for riders have been found in the square, and which was whose is argued over.",
  },
  "lm-0200": {
    facts: [
      "On 15 February young men of good family ran round the hill with nothing on but a goatskin. Women let themselves be struck with the strips, since it was said to help them have children.",
      "At this feast in 44 BC Mark Antony, who was one of the runners, held out a crown to Caesar three times. Caesar pushed it away, and the crowd cheered. A month later he was dead.",
      "A pope put an end to the run only at the end of the fifth century.",
    ],
    today: "Not found for certain. In 2007 a camera was let down into a vaulted room with mosaic and shells under the House of Augustus, and the news went round the world. Most scholars think it is a garden grotto. The famous bronze wolf on the Capitol may be medieval.",
    read: "Lupercal",
  },
  "lm-0201": {
    facts: [
      "On 17 March 44 BC, two days after the murder, the Senate met here because the Forum was too dangerous. Cicero spoke for an amnesty. The murderers went free, and all that Caesar had decided remained in force.",
      "On this ground the house of Spurius Cassius had stood. He was put to death because he was thought to want to be king, and his house was torn down.",
    ],
    today: "Nothing has been found.",
    read: "Temple of Tellus",
  },
  "lm-0202": {
    facts: [
      "King Servius is said to have ordered a coin to be paid here for every child that was born, and others at every coming of age and every death. In that way he knew how many people Rome had.",
      "In the grove stood a lotus tree older than the temple. The Vestals hung their hair on it when it was cut.",
    ],
    today: "Nothing stands. An inscription of 41 BC about the wall of the grove was found near Via in Selci.",
    read: "Temple of Juno Lucina",
  },
  "lm-0203": {
    facts: [
      "In 62 BC the women kept the secret feast of the goddess at Caesar's house. Clodius got in, dressed as a girl with a lute, because he was in love with Caesar's wife. His voice gave him away. Caesar divorced her, saying that his wife must be free even of suspicion.",
      "Wine was brought in, but one had to call it milk, and the jar was the honey pot.",
    ],
    today: "Nothing has been found.",
    read: "Bona Dea",
  },
  "lm-0204": {
    facts: [
      "The painter Fabius was proud of his work, but his own class shook their heads at it. His grandson Quintus Fabius Pictor became the first Roman to write a history of Rome, in Greek.",
    ],
    today: "Nothing has been found. The temple stood on the Quirinal, where the papal and later royal palace was built.",
    read: "Salus",
  },
  "lm-0205": {
    facts: [
      "At her games beans and chick peas were thrown to the people. In the theatre the actresses took off their clothes. When the stern Cato saw that the crowd was too shy to ask for it in his presence, he got up and left, so as not to spoil the fun.",
    ],
    today: "Nothing has been found.",
    read: "Flora (mythology)",
  },
  "lm-0206": {
    facts: [
      "Romans swore by him with the short word mediusfidius. If one did it at home, one had to go out under the open sky.",
      "Around 150 the Christian Justin saw an altar of Semo Sancus in Rome and read the name as Simon. He took it for proof that the Romans prayed to Simon the magician from the Bible. The stone that he saw was found in 1574, on the Tiber island.",
    ],
    today: "Nothing has been found of the temple.",
    read: "Sancus",
  },
  "lm-0207": {
    facts: [
      "Martial uses it to tell a friend the way: from here one sees the old temple of Jupiter on one side and the new one on the other.",
      "Nobody knows if it was truly older than the great temple. Its name says so, and the Romans believed it.",
    ],
    today: "Nothing has been found. It was on the Quirinal, near today's Via delle Quattro Fontane.",
  },
  "lm-0208": {
    facts: [
      "The old name terebinthus is a tree, the turpentine tree. Perhaps it is only a misheard tiburtinum, travertine.",
      "Guidebooks for pilgrims of the twelfth century describe it as a tomb of Nero, as high as Castel Sant'Angelo and covered with wonderful stones.",
    ],
    today: "Gone. Its stone is said to have gone into the steps of Saint Peter's. Remains of the foundation were seen in the twentieth century.",
  },
  "lm-0209": {
    facts: [
      "Drivers who had been run over drank the dung of wild boar, dried and in water, against bruises and cramps. Nero did too, says Pliny, to look like a real charioteer.",
      "A three-horse team was harder to drive than one of four, since the third horse only ran along on a loose rein.",
    ],
    today: "Nothing. The ground lies under the houses beside Via Giulia.",
    read: "Trigarium",
  },
  "lm-0210": {
    facts: [
      "The text on the altar forbids anyone to plant, build or trade inside the boundary stones. Every new magistrate of the district had to swear to keep the feast on 23 August.",
      "Fourteen such altars may have been planned, one for each region. Three are known.",
    ],
    today: "The altar was found in 1889 under the building across from the church of Sant'Andrea al Quirinale.",
    stands: true,
  },
  "lm-0211": {
    facts: [
      "In the tomb lay a woman named Minatia Polla. Her marble head is one of the finest portraits of a young girl from the time of Tiberius.",
      "The builder was probably another man, Artorius Geminus. The family that gave the tomb its name moved in later.",
    ],
    today: "It was found in 1880 when the river walls were built, and stands today inside the museum at the Baths of Diocletian.",
    stands: true,
  },
  "lm-0212": {
    facts: [
      "Clodius, a politician who promised the poor free corn, had this temple set on fire in the fifties BC. Cicero says that he wanted to destroy the lists kept in it.",
      "About 200,000 men had a right to free corn, some 33 kg of wheat a month. Each had his day and his door. Gravestones mention it with pride, since it showed that a man was a full citizen of Rome.",
    ],
    today: "The base and two columns that were put up again stand in Via delle Botteghe Oscure. They were found in 1938 when the street was made wider.",
    stands: true,
    photos: [
      { file: "temple-of-nymphs.jpg", shows: "The columns between the houses of Via delle Botteghe Oscure.", by: "Chabe01", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Temple_Nymphes_-_Rome_(IT62)_-_2021-08-30_-_5.jpg", size: [1100, 825] },
    ],
  },
  "lm-0213": {
    facts: [
      "Brutus Callaicus had been the first Roman general to reach the Atlantic in the north-west of Spain. His men refused to cross a small river there, since they took it for Lethe, the river of forgetting. He went over alone and called back each of them by name.",
      "His friend, the poet Accius, wrote the verses that stood at the entrance.",
    ],
    today: "Columns and steps lie in the cellars round the church of San Salvatore in Campo.",
    stands: true,
  },
  "lm-0214": {
    facts: [
      "In a city of about a million people stores were everywhere. Fires, thieves and rats were the great worries, and guards slept in the building.",
    ],
    today: "Rooms on four levels under the Palazzo Specchi in Via di San Paolo alla Regola, in part with their floors and paintings. The name is a modern guess.",
    stands: true,
  },
  "lm-0215": {
    facts: [
      "A herald had to be loud. He opened the games, called out the winners, announced auctions and funerals and asked for silence at a sacrifice. The actor's trade and his were not quite honourable: a herald could not hold office in many towns.",
    ],
    today: "Rooms with tall painted servants at the foot of the Palatine, towards the Circus Maximus. The mosaic of the heralds found here is about a century younger than this game.",
    stands: true,
  },
  "lm-0216": {
    facts: [
      "On the great relief from this cave the faces of the gods still have their thin gold leaf, and much of the colour.",
      "It was found in 1973, when the floor of the church was being repaired. The cave had been filled up with rubble and broken statues around 400.",
    ],
    today: "The cave is under the church of Santo Stefano Rotondo. The relief is in the museum at the Baths of Diocletian.",
    stands: true,
    read: "Santo Stefano al Monte Celio",
  },
  "lm-0217": {
    facts: [
      "In the fifth century the house burned down. In the ruins lay more than 800 small coins, the savings of somebody who did not come back.",
      "The water that ran into its tank is the same that comes out of the Trevi Fountain today, a few steps away.",
    ],
    today: "Walls up to 8 m high, found around 2000 under an old cinema. They can be visited as the City of Water.",
    stands: true,
  },
  "lm-0218": {
    facts: [
      "Marcus Aurelius was born on the Caelian in 121. Hadrian played on the family name Verus and called the honest boy Verissimus, the most truthful.",
      "He thanks his mother in his Meditations for piety, for open hands and for a simple way of life, far from that of the rich.",
    ],
    today: "Two courts with their basins, and the road beside them, under the old military hospital and the San Giovanni hospital.",
    stands: true,
    read: "Domitia Calvilla",
  },
  "lm-0219": {
    facts: [
      "There were so many statues here that Augustus moved some down to the Field of Mars, so that people could get through.",
      "Once a year dogs were nailed to poles of elder wood and carried round, because they had slept when the Gauls came. A goose rode along in a litter, on purple cushions.",
      "Soldiers who left the army had their rights written on bronze. The originals hung on these walls.",
    ],
    today: "Nothing is left of the square. The ground is covered by streets, houses and gardens on the south side of the Capitol.",
    read: "Temple of Jupiter Optimus Maximus",
  },
  "lm-0220": {
    facts: [
      "Between the camp and the old rampart people have found a shrine that soldiers of the Guard had paid for, and a portico with tufa columns beside a large paved ground. Nobody knows how they belonged together, so this building is a guess made from those finds.",
      "In AD 51 the Guard was drawn up on this field to see the British king Caratacus led past in chains. He spoke so well that Claudius let him live.",
      "The tortoise was more than a show. Cassius Dio writes that the shields closed so tightly that men could walk over them, and even horses and carts.",
    ],
    today: "Nothing can be seen. Streets and apartment blocks between the Termini station and the Castro Pretorio cover the field.",
    read: "Castra Praetoria",
  },
  "gate-0001": {
    facts: [
      "On 1 November 82 BC the civil war was decided in front of this gate. Sulla fought all day and into the night, and some 50,000 men are said to have died.",
      "Near by was the field where Vestals who had broken their vow were buried alive.",
    ],
    today: "Pieces of the gate were seen in the nineteenth century when the ministry of finance was built. Nothing can be visited.",
    read: "Porta Collina",
  },
  "gate-0003": {
    facts: [
      "Outside this gate lay the pits for the poor and the place where slaves were put to death. Crows and wolves came there, writes Horace. Maecenas turned part of it into his gardens.",
      "Fifty years after the day of this game a rich knight dedicated the old gate to the emperor Gallienus, \"whose unbeaten courage is only surpassed by his piety\". By then half the empire was lost. That text is still on it.",
    ],
    today: "The middle arch, squeezed in beside the church of San Vito. The two smaller ones at the sides were removed in the fifteenth century.",
    stands: true,
    photos: [
      { file: "porta-esquilina.jpg", shows: "The arch beside the church of San Vito.", by: "Panairjdde", licence: "CC SA 1.0", source: "https://commons.wikimedia.org/wiki/File:Arco_di_Gallieno_o_Porta_Esquilina_-_lato_interno_-_Panairjdde.jpg", size: [675, 900] },
    ],
    read: "Arch of Gallienus",
  },
  "gate-0005": {
    facts: [
      "Two consuls of AD 10, Dolabella and Silanus, put their names on the arch. It took the place of an older gate of the city wall.",
      "Fifty years later Nero's aqueduct was built right over it. So the arch now carries a piece of water channel in brick on its back.",
      "Saint John of Matha, who bought back Christian slaves, had a cell on top of it. He died there in 1213.",
    ],
    today: "It stands and people walk through it every day, on the Caelian hill beside San Tommaso in Formis.",
    stands: true,
    photos: [
      { file: "arch-of-dolabella.jpg", shows: "The arch, with Nero's aqueduct on top of it.", by: "m/m", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:Arco_di_Dolabella_e_Acquedotto_Claudio_692.jpg", size: [675, 900] },
      { file: "arch-of-dolabella-near.jpg", shows: "The travertine arch from close by. The text of the consuls is above it.", by: "LPLT", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Porte_Caelimontane_externe.JPG", size: [900, 675] },
    ],
    read: "Arch of Dolabella",
  },
  "gate-0006": {
    facts: [
      "An aqueduct ran over it and leaked, so that Juvenal calls it the dripping gate.",
      "Here young Horatius, coming home from his victory over the three Curiatii, met his sister. She wept for one of the dead, to whom she had been engaged, and he killed her.",
    ],
    today: "Some blocks near the east end of the Circus Maximus.",
    stands: true,
    read: "Porta Capena",
  },
  "gate-0008": {
    facts: [
      "There was a story about the bronze head. The commander Genucius Cipus rode out through this gate, and horns grew on his forehead. The priests said that he would be king if he came back. So he went into exile of his own free will.",
    ],
    today: "Nothing can be seen. The gate stood near today's Viale Aventino.",
  },
  "gate-0010": {
    facts: [
      "The name can mean the gate of the triplets. Some thought of the three Horatii, who fought the three Curiatii for Rome.",
      "Outside it beggars waited for travellers. Plautus already makes jokes about them.",
    ],
    today: "Nothing is left above the ground.",
  },
  "gate-0012": {
    facts: [
      "In 477 BC all 306 men of the Fabius family marched out by the right passage to fight Veii on their own. None came back, and only a boy who had stayed at home kept the family going. After that superstitious people would not leave by that side.",
    ],
    today: "Nothing is left above the ground.",
  },
  "wall-0001": {
    facts: [
      "King Servius Tullius is said to have built the wall in the sixth century BC. What is seen today was put up after the Gauls had taken and burned Rome in about 390 BC. The stone came from the quarries of Veii, an enemy that had just been conquered.",
      "Many blocks carry marks of the masons. They look like Greek letters, so the workers may have come from the south.",
      "In this game the wall is 600 years old and no longer needed. People have their houses and gardens on it. Horace already praised the walk on the sunny rampart. Sixty years later Aurelian had to build a new wall in a hurry.",
    ],
    today: "The longest piece, almost 100 m, stands beside the main station, Termini. More of it is inside the station, in the shops of the lower floor.",
    stands: true,
    photos: [
      { file: "servian-wall.jpg", shows: "The wall beside Termini station.", by: "Salvatore Falco", licence: "CC SA 1.0", source: "https://commons.wikimedia.org/wiki/File:Servian_Wall-Termini_Station.jpg", size: [675, 900] },
      { file: "servian-wall-station.jpg", shows: "A piece of the wall inside the station.", by: "Szilas", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:New_passenger_building_-_Interior_-_2.jpg", size: [900, 600] },
    ],
    read: "Servian Wall",
  },
  "wall-0002": "wall-0001",
  "wall-0003": "wall-0001",
  "wall-0009": {
    facts: [
      "Hannibal came up to the walls of Rome in 211 BC and rode along them, but he did not dare to attack. It is told that the field on which he was camping was sold in the city that very day, at the full price.",
      "In 87 BC, in the civil war between Marius and Sulla, openings for catapults were cut in this stretch.",
    ],
    today: "Several pieces stand on the Aventine, in the streets round Piazza Albania and Via di Sant'Anselmo.",
    stands: true,
    photos: [
      { file: "servian-wall-aventine.jpg", shows: "The wall in Via di Sant'Anselmo.", by: "Lalupa", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Ripa_-_le_mura_a_via_di_sant_anselmo_051211-06.JPG", size: [1100, 825] },
    ],
    read: "Servian Wall",
  },
  "wall-0010": "wall-0009",
  "wall-0012": "wall-0001",
  "wall-0013": "wall-0014",
  "wall-0014": {
    facts: [
      "The blocks are about two Roman feet high, 59 cm. They were laid in turns, one row along the wall and the next into it.",
      "Where the hill was steep, the wall stood halfway up the slope and held back the earth behind it.",
    ],
    today: "Small pieces between the houses: on the traffic island at Largo Magnanapoli, in the palace next to it, and in Via Salandra.",
    stands: true,
    photos: [
      { file: "servian-wall-magnanapoli.jpg", shows: "Blocks of the wall on the traffic island at Largo Magnanapoli.", by: "Lalupa", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Monti_-_mura_serviane_a_Magnanapoli_1010002.JPG", size: [1100, 825] },
      { file: "servian-wall-salandra.jpg", shows: "The wall in Via Salandra.", by: "Lalupa", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Sallustiano_-_mura_serviane_a_via_Salandra_1010013.JPG", size: [900, 675] },
    ],
    read: "Servian Wall",
  },
  "wall-0015": "wall-0014",
  "aq-0001": {
    facts: [
      "The praetor Quintus Marcius Rex built it for 180 million sesterces, probably from the booty of Corinth and Carthage. Priests read in the Sibylline Books that the water should not come to the Capitol. He won the argument.",
      "It was the best water of Rome: cold, clear and healthy. Frontinus reserved it for drinking only. In summer Nero took a swim at its spring. People thought that a disgrace, and he fell ill.",
    ],
    today: "Rome drinks from the same springs again since 1870. Few arches of the old line are left in the city, but one arch of Augustus became the Tiburtine Gate.",
    stands: true,
    read: "Aqua Marcia",
  },
  "aq-0002": "aq-0001",
  "aq-0003": "aq-0001",
  "aq-0004": {
    facts: [
      "It was paid for with the booty from King Pyrrhus, who had come to Italy with elephants and won his battles at too high a price.",
      "The water came from the river itself and was often muddy. In Frontinus' time it went to gardens and to the dirtier jobs.",
    ],
    today: "The channel is underground. Pieces have been found near the main station.",
    read: "Aqua Anio Vetus",
  },
  "aq-0005": {
    facts: [
      "Appius Claudius built it in the same year as the Appian Way. Both kept his name. He is said to have dragged out his term of office with tricks until the work was finished.",
      "He went blind in old age. When Rome was about to make peace with Pyrrhus, he had himself carried into the Senate and wished that he were deaf as well, so as not to hear such a thing.",
    ],
    today: "Almost all of it was underground. Nothing can be visited in the city.",
    read: "Aqua Appia",
  },
  "aq-0006": "aq-0005",
  "aq-0007": "aq-0005",
  "aq-0008": "aq-0001",
  "aq-0009": "aq-0011",
  "aq-0010": "aq-0011",
  "aq-0011": {
    facts: [
      "Nero had this branch built for the ponds and fountains of his Golden House. Later emperors led it on to the palace on the Palatine.",
      "Severus and Caracalla repaired it in 201, nine years before the day of this game.",
      "Water ran by its fall alone. Frontinus, who was in charge of the aqueducts around the year 100, was proud of them: who would compare the idle pyramids, or the useless but famous works of the Greeks, with so many needful buildings?",
    ],
    today: "Long rows of arches on the Caelian, in Via Statilia and in the park of Villa Wolkonsky, and a few tall ones at the foot of the Palatine.",
    stands: true,
    photos: [
      { file: "arcus-neroniani.jpg", shows: "The last arches between the Caelian and the Palatine.", by: "MM", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:RomaAcquedottoTraCelioePalatino.JPG", size: [1100, 859] },
    ],
    read: "Aqua Claudia",
  },
  "aq-0013": "aq-0014",
  "aq-0014": {
    facts: [
      "The water has its name from a girl, it is said, who showed thirsty soldiers the spring. It was very soft and cold, and Romans liked to jump into it after sport.",
      "Caligula tore part of it down to use the stone for an amphitheatre. Claudius repaired it in 46 and says so on the arch in rather plain words.",
      "It ran mostly underground, and so it was the only aqueduct that never quite stopped after antiquity.",
    ],
    today: "It still brings water to Rome. The Trevi Fountain is its end, and the fountains of Piazza Navona hang on it too. Arches can be seen in Via del Nazareno, and in the basement of a department store near by.",
    stands: true,
    photos: [
      { file: "aqua-virgo.jpg", shows: "Arches of the aqueduct in Via del Nazareno, now below the street.", by: "Lalupa", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Colonna_-_arcate_Acqua_Vergine_a_via_del_Nazzareno_1610.JPG", size: [1100, 825] },
      { file: "aqua-virgo-store.jpg", shows: "Fifteen arches were found under a department store in Via del Tritone.", by: "Alexxant", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Resti_dell%27acquedotto_dell%27Acqua_Vergine_alla_Rinascente.jpg", size: [900, 675] },
    ],
    read: "Aqua Virgo",
  },
  "aq-0015": {
    facts: [
      "The water was so bad that nobody could drink it. Augustus had it brought for his sea battles, on a basin 530 m long in Trastevere. Thirty warships and 3,000 fighters met there in 2 BC.",
      "Afterwards it watered the gardens. Trastevere drank it only when the bridges were being repaired and the good water was cut off.",
    ],
    today: "Nothing can be seen in the city.",
    read: "Aqua Alsietina",
  },
  "aq-0016": {
    facts: [
      "It turned the wheels of the flour mills on the Janiculum. In 537 the Goths cut the aqueducts, and the mills stood still. The general Belisarius put water wheels on boats in the Tiber, and Rome had bread again.",
    ],
    today: "Its line is still in use. Pope Paul V repaired it from 1608 on and led it to his great fountain on the Janiculum. Most of the water comes from the lake of Bracciano now.",
    read: "Aqua Traiana",
  },
  "aq-0017": {
    facts: [
      "Caligula began it and Claudius finished it in 52, after fourteen years. The Anio Novus on top had a channel some 87 km long.",
      "Together the two could fill the highest hills. Frontinus found that a good part of the water was stolen on the way. Landowners bored holes, and the men who kept the pipes took bribes.",
    ],
    today: "The great row of arches that one sees outside the city, in the Park of the Aqueducts, belongs to this line. Some are 27 m high.",
    stands: true,
    photos: [
      { file: "aqua-claudia.jpg", shows: "The arches in the Park of the Aqueducts, outside the city.", by: "Chris 73", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Aqua_Claudia_04.jpg", size: [1100, 825] },
      { file: "aqua-claudia-row.jpg", shows: "The long row in the fields south-east of Rome.", by: "Chris 73", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Aqua_Claudia_01.jpg", size: [900, 246] },
    ],
    read: "Aqua Claudia",
  },
  "aq-0018": "aq-0017",
  "aq-0019": "aq-0014",
  "kind-flats": {
    like: "Nobody knows who lived in this house, or what stood on this very spot. It is filled in after the blocks that have been found. The photos show such blocks, in Rome and in its harbour town Ostia, not this one.",
    facts: [
      "Most of Rome lived in rented flats. A late list counts some 46,000 blocks and only about 1,800 private houses, though it may have counted flats rather than whole buildings.",
      "The best flats were at the bottom. The higher one climbed, the smaller, hotter and cheaper the rooms became, and the last to hear of a fire lived under the roof.",
      "They were built too high and too cheaply. Augustus allowed about 21 m and Trajan about 18 m, and still they came down. Cicero, who let houses himself, wrote after one collapse that he could now ask more rent for a new one.",
      "Few flats had a kitchen or water. One fetched water at the fountain in the street, ate at the corner and shared a toilet with the neighbours.",
    ],
    today: "One stands in Rome itself: the Insula dell'Ara Coeli at the foot of the Capitol. It came to light when an old church was cleared away under Mussolini, with shops at the bottom and several floors of flats above them. You can visit it in the game too. The best place to walk among such houses is Ostia, where whole streets of them are left, up to the second floor.",
    photos: [
      { file: "ostia-insula.jpg", shows: "The House of Diana in Ostia, a block of flats over shops, from about AD 150.", by: "Dennis G. Jarvis", licence: "CC BY-SA 2.0", source: "https://commons.wikimedia.org/wiki/File:Insula_in_Ostia.jpg", size: [1100, 730] },
      { file: "insula-ara-coeli.jpg", shows: "The block below the Capitol in Rome. Its ground floor lies under the street of today.", by: "Chabe01", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Insula_Ara_Coeli_-_Rome_(IT62)_-_2021-08-27_-_2.jpg", size: [1100, 825] },
    ],
    read: "Insula (building)",
  },
  "kind-houses": {
    like: "Nobody knows whose house this was. It is filled in after houses that have been found. The photos show a house in Ostia, which is about a hundred years younger than the time of this game, and a house front in Rome.",
    facts: [
      "A house of one's own was a luxury. A late list counts only about 1,800 in the whole city.",
      "From the street one saw little more than a door and small windows high up. The rooms looked inward, to a court with light and air. The rooms at the street were often let as shops.",
      "At dawn people who hoped for a favour stood in line at the doors of richer ones to wish them good morning. They got a little money or something to eat for it.",
    ],
    today: "In Rome some lie under churches. Under Santi Giovanni e Paolo on the Caelian Hill one can walk through painted rooms, and the front still stands along the street. In Ostia and Pompeii one can go from house to house.",
    photos: [
      { file: "ostia-domus.jpg", shows: "The House of Cupid and Psyche in Ostia, from the fourth century, with its little garden court on the right.", by: "Marie-Lan Nguyen", licence: "CC BY 2.5", source: "https://commons.wikimedia.org/wiki/File:Domus_di_Amore_e_Psiche_Ostia_Antica_2006-09-08_n1.jpg", size: [1100, 733] },
      { file: "ostia-domus-floor.jpg", shows: "A floor of coloured marble in the same house.", by: "Marie-Lan Nguyen", licence: "CC BY 2.5", source: "https://commons.wikimedia.org/wiki/File:Domus_di_Amore_e_Psiche_Ostia_Antica_2006-09-08_n4.jpg", size: [900, 598] },
      { file: "clivus-scauri.jpg", shows: "The front of old houses on the Clivo di Scauro in Rome, now the wall of a church.", by: "Lalupa", licence: "public domain", source: "https://commons.wikimedia.org/wiki/File:Celio_-_Clivo_di_Scauro_-_la_casa_romana_ingresso_1765.JPG", size: [675, 900] },
    ],
    read: "Domus",
  },
  "kind-mansions": {
    like: "Nobody knows which family lived here. The house is filled in after those that have been found. The photos show the House of the Vettii in Pompeii, which the volcano buried in AD 79, some 130 years before the time of this game.",
    facts: [
      "The great hall behind the door was open in the middle of its roof. Rain fell into a basin in the floor and ran on into a cistern under it.",
      "The house was meant to be looked into. The door stood open in the morning, and from the street one saw through the hall right to the garden, so that everybody knew how rich the owner was.",
      "The Vettii were probably two freed slaves who had made money in wine. They kept two strong boxes in the hall, where every guest would see them.",
    ],
    today: "The House of the Vettii was opened again in 2023 after twenty years of repairs. In Rome the houses of Augustus and Livia on the Palatine can be visited, with their painted walls.",
    photos: [
      { file: "pompeii-atrium.jpg", shows: "The hall of the House of the Vettii, with the basin for the rain and the garden behind.", by: "Mary Harrsch", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Atrium_of_the_House_of_the_Vetti_facing_the_peristyle_Pompeii_Walk.jpg", size: [960, 516] },
      { file: "pompeii-atrium-garden.jpg", shows: "The same hall, with its painted walls.", by: "Mary Harrsch", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Atrium_with_impluvium_in_the_House_of_the_Vetti_Pompeii.jpg", size: [500, 667] },
    ],
    read: "Domus",
  },
  "kind-shops": {
    like: "This shop is filled in after those that have been found. The photos show others: in Pompeii, which the volcano buried in AD 79, some 130 years before the time of this game, and in Trajan's Market in Rome.",
    facts: [
      "A Roman shop was one room with a doorway as wide as the room itself. At night it was closed with planks that slid along a groove in the threshold, and many of these grooves can still be seen.",
      "A ladder led to a loft over the shop, where the keeper and the family slept. \"Born in a loft\" was a way to say that somebody came from nothing.",
      "Many keepers were freed slaves who ran the shop for their former owner. Some got rich and put it on their tombs, with a picture of the shop.",
      "Shops spilled out into the streets until Domitian forbade it, about AD 92. Martial was glad: barber, innkeeper, cook and butcher keep to their own doorsteps now, he wrote. It is Rome again, and not long ago it was one big shop.",
    ],
    today: "Whole rows of shops stand in Pompeii, Herculaneum and Ostia. In Rome itself one can walk past them in Trajan's Market, on the street called Via Biberatica.",
    photos: [
      { file: "pompeii-shops.jpg", shows: "A row of shops at the forum of Pompeii.", by: "Radomil", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Pompeje_Forum_sklepy.jpg", size: [960, 720] },
      { file: "via-biberatica.jpg", shows: "The Via Biberatica in Trajan's Market in Rome, with its shop doors.", by: "Greg O'Beirne", licence: "CC BY 2.5", source: "https://commons.wikimedia.org/wiki/File:ViaBiberaticaTrajansMarket_gobeirne.jpg", size: [900, 285] },
      { file: "pompeii-thermopolium-front.jpg", shows: "A food shop in Pompeii, open to the street over its whole width.", by: "Mosborne01", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Pompeii_thermopolium_exterior.jpg", size: [900, 675] },
    ],
    read: "Taberna",
  },
  "kind-stores": {
    like: "This storehouse is filled in after those that have been found. The photos show two in Ostia, the harbour town of Rome.",
    facts: [
      "Rome could not feed itself. Grain, oil and wine came by sea to Ostia, went up the Tiber on barges and had to be kept dry until somebody ate it. Late lists count nearly 300 storehouses in the city.",
      "They were built against thieves and fire, with thick walls, few doors and narrow windows high up. Ramps instead of stairs led to the upper floors, which is easier with a sack on the back.",
      "One could also rent a room there for money and valuables. The house rules were written up at the door, and the owner did not answer for gold and silver.",
    ],
    today: "One with its proud brick gate stands in Ostia. Its name is still over the door: it belonged to Epagathus and Epaphroditus, both freed slaves by their names. In Rome parts of the great stores by the river are left in the quarter of Testaccio.",
    photos: [
      { file: "ostia-horrea.jpg", shows: "The gate of the storehouse of Epagathus and Epaphroditus in Ostia, from about AD 150.", by: "Sailko", licence: "CC BY 3.0", source: "https://commons.wikimedia.org/wiki/File:Ostia,_horrea_epagathiana_01.JPG", size: [1100, 749] },
      { file: "ostia-dolia.jpg", shows: "A store in Ostia with big jars sunk into the ground, for wine or oil.", by: "Marie-Lan Nguyen", licence: "CC BY 2.5", source: "https://commons.wikimedia.org/wiki/File:Magazzino_dei_Doli_Ostia_Antica_2006-09-08.jpg", size: [900, 600] },
    ],
    read: "Horreum",
  },
  "kind-workshops": {
    like: "Nobody knows what was made in this workshop. The photos show two trades in Pompeii, which the volcano buried in AD 79, some 130 years before the time of this game.",
    facts: [
      "Bakers ground their own flour. A donkey or a slave walked round and round to turn the mill of lava stone, a few steps from the oven. In one oven in Pompeii 81 loaves were found, put in on the day of the eruption.",
      "Cleaners trod the clothes with their feet in tubs of water and old urine, which takes out grease. The jars to collect it stood in the street.",
      "Vespasian put a tax on that urine. When his son Titus found this disgusting, the emperor held a coin under his nose and asked if it smelled.",
    ],
    today: "Bakeries with their mills and ovens can be seen in Pompeii and Ostia, and so can the tubs of the cleaners.",
    photos: [
      { file: "pompeii-bakery.jpg", shows: "A bakery in Pompeii, with its mills of lava stone and the oven on the left.", by: "Isaac Harjo of Prowalk Tours", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Bakery_with_oven_and_mills_Pompeii_ProWalk_Tours.jpg", size: [960, 465] },
      { file: "pompeii-fullery.jpg", shows: "A basin for washing in the laundry of Stephanus in Pompeii.", by: "Falk2", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:I08_170_Fullonica_Stephani,_Atrium_mit_W%C3%A4schebecken.jpg", size: [900, 600] },
      { file: "pompeii-oven.jpg", shows: "A bread oven in Pompeii.", by: "Yair Haklai", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Bakery_in_Pompeii.jpg", size: [426, 900] },
    ],
    read: "Fullonica",
  },
};
