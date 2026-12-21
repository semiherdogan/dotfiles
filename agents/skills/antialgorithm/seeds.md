# Seeds

## How to roll

Run `openssl rand -hex 32` once per seed. Read the output as bytes: hex chars 1-2 are byte 0, 3-4 are byte 1, and so on. Each axis takes the next unused byte. The index is the byte value (0-255) mod the length of the list.

Axis order for `visual`: method family (mod 4, in the order of the four family lists below), method within that family, color, layout, type, verb, scale, setting, region, anchor coin, anchor. The anchor coin is an even byte for the NO_ANCHOR list and an odd byte for the ANCHOR list. Verb and scale use the lists under IDEA.

For `text` and `idea`: roll their own axes in the order the lists appear below (text: voice, entry, register; idea: verb, constraint, scale, pressure), then setting, region and anchor. The anchor comes from the ANCHOR list only.

Axes are either kept or open. Kept axes are the ones the user or the subject already set. Open axes are all the others.

Procedure:

1. Kept axes keep their value and use no byte. If the anchor is kept, skip the anchor coin byte too.
2. Roll all open axes first, in the fixed order above. Only then apply the checks.
3. Apply these checks in this order. Repeat them until none applies.
   - a. The method is in FIXED_COLOR. If the color is open, set it to "the method's own colors" (no byte). If the color is kept, reroll the method (family byte and method byte).
   - b. The color is "the method's own colors" but the method is not in FIXED_COLOR. Reroll the color.
   - c. A CLASH pair matches, or the color is "the colors of a machine screen" and the method family is not "screen and machine". Reroll the open axis of the pair. If both are open, reroll the later one in roll order. To reroll the anchor, reroll the coin and the anchor. For the machine screen case, if the color is kept, reroll the method.
   - d. If every axis in a clash is kept, do not reroll. Tell the user the kept axes clash and ask them to keep fewer.
   - Each reroll takes the next unused byte or bytes.
4. To roll one axis again later, take new bytes for that axis only, then run the checks. Rerolling the method also rerolls the color, unless the color is kept.
5. Visual axes are method, color, layout and type. Subject axes are verb, scale, setting, region and anchor. When a visual seed follows a set subject (set by the user or by an earlier idea seed), keep the subject axes and roll only the visual axes.

Other rules:

- If the bytes run out, run openssl again.
- Write the seed out as `axis: value` lines.
- There is no history: seeds do not avoid values from past sessions.

## METHOD_FAMILIES

### hand and print

0. woodcut
1. screen print
2. rubber stamp
3. spray stencil
4. cut paper collage
5. photocopy zine
6. gouache
7. ink brush
8. ballpoint sketch
9. marker on cardboard
10. embroidery
11. hand painted shop sign
12. children's crayon drawing
13. spray paint graffiti
14. chalk on pavement

### screen and machine

0. LED dot matrix
1. old CRT screen
2. thermal receipt printer
3. brutalist web page
4. early 3D video game
5. phone screenshot
6. spreadsheet chart
7. vector icon set
8. glitched video frame
9. airport departure board
10. arcade cabinet art
11. e-ink display
12. low poly render
13. CAD wireframe
14. pixel font on a car dashboard

### camera and science

0. flash film photo
1. long exposure photo
2. infrared photo
3. x-ray image
4. thermal camera image
5. satellite image
6. microscope image
7. security camera still
8. night vision footage
9. macro photo
10. drone photo from straight above
11. sonar scan
12. weather radar map
13. motion blur photo
14. underwater photo

### material and light

0. neon tubes
1. stained glass
2. mosaic tiles
3. glazed ceramic
4. glossy 3D render
5. chrome and glass render
6. holographic foil
7. clay model photo
8. inflatable plastic
9. folded paper
10. string and pins
11. carved wood relief
12. light painting
13. shadow puppets
14. frosted acrylic with backlight

## VISUAL

### color

0. one ink only
1. black and white with one accent
2. two colors that clash
3. colors taken from the subject's material
4. full color with one hue in charge
5. very pale and high key
6. very dark and low key
7. fluorescent
8. only earth colors
9. metallic
10. colors of a place at a set hour
11. gray with one warm spot
12. cold colors only
13. warm colors only
14. the colors of a machine screen
15. colors of food

### layout

0. subject huge and cropped by the edges
1. subject tiny in a large empty field
2. seen from straight above
3. seen from far below
4. one detail very close
5. one thing repeated many times
6. split into two halves
7. the text is the image
8. strong diagonal
9. low and off center
10. deep layers from front to back
11. a crowd of small parts
12. a single line across the frame
13. framed by something in front
14. upside down or turned
15. one big shape and nothing else

### type

0. hand lettered
1. cut out letters
2. stencil letters
3. tall condensed
4. very wide
5. old style serif
6. typewriter
7. flowing script
8. stacked words
9. type on a curve
10. only small type
11. one giant word
12. letters built from the subject
13. mixed found letters
14. no type at all if allowed
15. type set vertically

## TEXT

### voice

0. a witness in first person
1. instructions in second person
2. a plain list
3. a short letter
4. overheard dialogue
5. one long sentence
6. short fragments
7. question and answer
8. a note left for someone
9. a review by someone tired
10. a child explaining it
11. someone who disagrees
12. a voice from the future looking back
13. a rumor passed on

### entry

0. a sound
1. a smell
2. a single object
3. a mistake
4. a rule
5. a place
6. the ending
7. a body feeling
8. a thing that is missing
9. a complaint
10. a habit
11. a misunderstanding
12. a gesture
13. a question nobody answers

### register

0. plain
1. formal
2. dry
3. warm
4. blunt
5. playful
6. terse
7. careful
8. nervous
9. proud

## IDEA

### verb

0. trade
1. hide
2. build
3. repair
4. sort
5. follow
6. trap
7. grow
8. deliver
9. swap
10. borrow
11. steal
12. listen
13. stack
14. balance
15. burn
16. wash
17. guess
18. herd
19. queue
20. bargain
21. cook
22. dig
23. signal
24. wait
25. measure
26. lose
27. rescue
28. copy
29. share

### constraint

0. only one try
1. it gets worse when you wait
2. you cannot see it directly
3. someone else controls half of it
4. all of it is borrowed and must go back
5. it only works in one place
6. two rules that fight
7. the tool wears out with use
8. the crowd decides
9. you are too small for it
10. nobody speaks the same language
11. the reward is also the cost
12. it must be done in silence
13. it happens to many at once

### scale

0. one person
1. a family
2. a street
3. a whole town
4. a crowd of strangers
5. a machine
6. an animal
7. a single room
8. two rivals
9. a team that does not get along

### pressure

0. a deadline
1. a rival
2. a debt
3. weather
4. a rule that changes
5. noise
6. hunger
7. a promise
8. a rumor
9. running out of space
10. a guest who will not leave
11. fatigue

## ANCHOR

0. ladder
1. bicycle
2. glove
3. mirror
4. bread
5. magnet
6. compass
7. hinge
8. fog
9. bee
10. copper
11. thread
12. lamp
13. drum
14. sponge
15. scissors
16. ice
17. cactus
18. radio
19. bridge
20. key
21. feather
22. brick
23. orange
24. train
25. coin
26. bone
27. cloud
28. button
29. mushroom
30. wire
31. fan
32. tooth
33. bell
34. window
35. kite
36. ash
37. honey
38. nail
39. moth
40. paint
41. tent
42. elevator
43. umbrella
44. cassette
45. dice
46. spoon
47. candle
48. lock
49. stairs
50. battery
51. garden hose
52. skateboard
53. laundry
54. traffic cone
55. ticket
56. alarm clock
57. snail
58. cable
59. balloon
60. ring
61. knot
62. crane
63. pump
64. mask
65. barcode
66. tire
67. zip
68. comb
69. fork
70. parachute
71. chair
72. puddle
73. smoke
74. chili
75. rice
76. sand
77. escalator
78. satellite dish
79. lemon
80. goat
81. camel
82. bamboo
83. lantern
84. scooter
85. vending machine
86. pigeon
87. ceiling fan
88. water tank
89. mango
90. plastic chair
91. antenna
92. glass bottle
93. sunflower
94. cardboard box
95. headphones
96. rug
97. tea glass
98. bus

## SETTING

0. a rooftop
1. a parking lot after closing
2. a highway service station
3. a night bus
4. a housing block courtyard
5. a shopping mall basement
6. the industrial edge of town
7. a stadium after the match
8. a train station
9. a border crossing
10. a student dorm
11. a market in the rain
12. a neighborhood still being built
13. an airport at night
14. a car wash
15. a laundromat
16. a wedding
17. a server room
18. a hospital corridor
19. a school gym
20. a gas station far from town
21. a food court
22. a construction crane cab
23. a bus depot
24. a hotel kitchen
25. a police station waiting room
26. a hair salon
27. a local radio station
28. a cemetery on a holiday
29. a car repair shop
30. a back yard
31. a supermarket at closing time
32. an apartment stairwell
33. a power plant
34. a funeral
35. a playground at dusk
36. a public pool
37. a post office
38. a phone repair stall
39. the open land outside town
40. the highest place nearby
41. the water nearest the town

## REGION

0. Georgia (the country)
1. northern Chile
2. Kerala
3. Hokkaido
4. the Scottish Highlands
5. Anatolia
6. Sicily
7. Ghana
8. Mongolia
9. Quebec
10. Java
11. the Faroe Islands
12. Oaxaca
13. Morocco
14. Finnish Lapland
15. the Philippines
16. Patagonia
17. Kenya
18. Vietnam
19. Iceland
20. Bavaria
21. Poland
22. Sri Lanka
23. the Andes of Peru
24. Portugal
25. Nigeria
26. Korea
27. Brazil's northeast
28. Ukraine
29. Ethiopia
30. Wales
31. Nepal
32. Senegal
33. Sardinia
34. Kazakhstan
35. the Basque Country
36. Tasmania
37. Cuba
38. Bangladesh
39. the American Midwest
40. Iran
41. Croatia
42. Colombia
43. Taiwan
44. Egypt
45. Norway
46. Bolivia
47. Uzbekistan

## NO_ANCHOR

0. no single object, build it from a pattern of the place
1. no single object, only type
2. no single object, a crowd of people
3. no single object, numbers or data from the subject
4. no single object, a field of light or color
5. no single object, the surface of the place up close

## FIXED_COLOR

Methods whose color is fixed by the method itself. This is a lookup list, not rolled.

0. x-ray image
1. thermal camera image
2. night vision footage
3. infrared photo
4. sonar scan
5. weather radar map
6. e-ink display
7. thermal receipt printer
8. photocopy zine
9. LED dot matrix
10. airport departure board
11. security camera still

## CLASH

Each line is a pair. If both sides match, reroll the open axis. If both are open, reroll the later one in the roll order.

0. layout "the text is the image" with type "no type at all if allowed" (reroll the open one; if both are open, type)
1. layout "the text is the image" with type "only small type" (reroll the open one; if both are open, type)
2. type "no type at all if allowed" with anchor "no single object, only type" (reroll the open one; if both are open, anchor)
3. layout "subject tiny in a large empty field" with type "one giant word" (reroll the open one; if both are open, type)
