// Racing associations (Renown factions), from BNT_Racing_Association_Index_v1.0.md in the Game Flow Bible v1.0 package.
export const FACTIONS={
"authority": {
"name": "Central Racing Authority",
"region": "Continental",
"desc": "The Central Racing Authority establishes the common sporting standards by which chariot racing is conducted throughout Vaern. Working alongside national racing organizations, it promotes consistent regulations, professional accreditation and responsible stewardship of the sport. Its recognition is valued by ambitious drivers, instructors and Stable owners seeking a reputation beyond their home region."
},
"ring": {
"name": "Vaern Leisure Association",
"region": "Continental",
"desc": "The Vaern Leisure Association represents the commercial world surrounding the races, from bookmakers and market traders to patrons of sporting entertainment. A legitimate association with extensive connections throughout Vaern, it is equally renowned for its discretion and its less respectable acquaintances. Few organizations understand the business of a winning wager quite so well."
},
"house-N1": {
"name": "Northreach Racing Council",
"region": "Northreach",
"desc": "The Northreach Racing Council coordinates the sporting interests of the Confederation’s fiercely independent territories. Its racing traditions celebrate hardy draft beasts, courageous drivers and the endurance required to master demanding courses. With strong ties to breeders and stockmen, the Council prizes sound husbandry as highly as success beneath the banners of Northreach."
},
"house-N2": {
"name": "Twin Crown Racing Authority",
"region": "Frosthall",
"desc": "Supported by the royal patronage of Frosthall’s two Crowns, the Twin Crown Racing Authority administers a distinguished tradition of professional racing. Precise driving, disciplined preparation and dependable equipment are hallmarks of its competitions. The Authority places particular value on the welfare of racing personnel and the long-term prosperity of the kingdom’s Stables."
},
"house-N3": {
"name": "Commonwealth Turf Club",
"region": "Greenvale",
"desc": "The Commonwealth Turf Club brings together Greenvale’s community racing traditions and professional sporting interests. From festival ovals to demanding woodland courses, its competitions reward clever tactics, skilled beast handling and careful preparation. The Club reflects the Commonwealth’s civic pride, with local sporting rivalries providing a lively foundation for national competition."
},
"house-N4": {
"name": "Ironhold Racing Guild",
"region": "Ironhold",
"desc": "The Ironhold Racing Guild stands at the intersection of sporting competition and the Clans’ celebrated craftsmanship. Its races showcase the work of wheelwrights, chariotwrights, harnessmakers and ram breeders, whose reputations are tested through independent racing Stables. Technical ingenuity, durable construction and the quality of a well-maintained turnout command considerable respect."
},
"house-N5": {
"name": "Sundaran Racing Commission",
"region": "Sundaran",
"desc": "The Sundaran Racing Commission administers the professional racing interests of Vaern’s foremost sporting destination. Its competitions draw celebrated drivers, wealthy patrons and accomplished Stables from across Erf, bringing diverse racing traditions into direct competition. With extensive international markets and specialist services, Sundaran offers a stage upon which sporting reputations become legends."
},
"house-N6": {
"name": "Grand Racing Moot",
"region": "Karthen",
"desc": "The Grand Racing Moot coordinates the racing interests of Karthen’s rival Hordes, bringing their celebrated sporting traditions together in contests of courage, endurance and hard-earned glory. Demanding terrain and fierce competition reward capable drivers, resilient equipment and powerful draft teams. A celebrated racing beast may command as much admiration as its driver."
},
"house-N7": {
"name": "Velmoran Racing Commission",
"region": "Velmora",
"desc": "The Velmoran Racing Commission oversees the Republic’s professionally organized racing competitions. Its sporting traditions emphasize technical precision, disciplined preparation and consistent performance under pressure. Supported by Velmora’s commercial and engineering interests, the Commission values efficient Stable management, dependable equipment and the tactical judgment necessary to succeed in a dangerous and demanding sport."
},
"house-N8": {
"name": "Royal Racing Authority of Zarashi",
"region": "Zarashi",
"desc": "Under the patronage of the Eternal Court, the Royal Racing Authority of Zarashi preserves the Dominion’s longstanding sporting traditions. Its historic courses and demanding desert trials celebrate precision, endurance and accumulated knowledge of beasts and terrain. Specialist craftsmanship and carefully cultivated racing stock reflect the distinction Zarashi places upon mastery of the sport."
}
};
export const factionName=id=>FACTIONS[id]?.name??id;
