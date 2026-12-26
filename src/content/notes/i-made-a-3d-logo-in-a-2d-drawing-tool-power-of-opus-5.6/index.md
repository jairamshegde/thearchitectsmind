---
title: 'I made a 3D logo in a 2D drawing tool : Power of Opus 5.6'
date: 2026-12-26
tags:
  - opus-5-6
  - drawing
  - browser-use
draft: false
bodyImages:
  - jh-note-1.png
  - jh-note-2.png
---

About four months ago, I used [Excalidraw](https://excalidraw.com/) for flow diagrams and system diagrams. I made them with the [excalidraw-diagram-skill](https://github.com/coleam00/excalidraw-diagram-skill) by coleam00. My go-to model was Sonnet 4.6 with medium thinking.
The skill is not bad at all. It checks its own diagrams, and it got me 85 to 90% of the way. But I still had to fix missed arrows and overlapping cards, and the last mile needed my final touch. I felt it was lacking somehow. My input might also be the problem, because those diagrams came from transcripts of long, 2-hour videos.
Then Opus 5.6 came out, and everyone was saying it’s good at 3D modelling. I wanted to give it a small try, with a twist. Take a 2D tool, make a 3D logo in it, and then animate it. Yeah, I know it’s crazy and confusing. I just wanted to try. I haven’t tried my old diagrams on Opus 5.6 yet, so this post doesn’t compare the two models.
So I opened Excalidraw to make a logo from my initials, J and H. I ended up with a 3D cube that solves itself like a Rubik’s cube. I never imagined that.
I didn’t draw it by hand. I described it to Claude, running Opus 5.6, and Claude placed the shapes on the canvas. My first message only asked for “a logo”, so I got a paper boat. Then I asked for a cube, with small blocks that light up to form J and H. After that, my job was to look at each version and say what was wrong.

The result? It’s in front of your eyes.
![3D-logo-of-my-initials](jh-note-1.png)

## The cube is 165 flat shapes
Excalidraw has no 3D. The code starts with the corners of each block in 3D space. It works out where a camera would see each corner. Then it joins those points into a flat shape with four sides.
108 of those shapes make the three faces you can see. The other 57 make the raised letters. Each raised block has a front, a lighter top and a darker side. Those two extra shades make the letters stand out from the cube.

## True cubes looked wrong

The first cube had 7 blocks along each edge, and the camera looked down on it. It had too many blocks. The top face also pulled my eye away from the letters.
We dropped to 5 blocks and lowered the camera. The angle was right now, but the letters looked bad. They filled the whole height of the cube and spilled over its edges. With 6 blocks, each letter got a border of plain blocks around it, and I could read both.
Then I noticed that the blocks looked stretched.
The math was fine. Every block was a true cube. But when you turn a cube 45 degrees, each side looks about 30% narrower, so every block looked too tall. We squashed the cube until the blocks looked square. That fixed the blocks and broke the cube, because the whole thing now looked like a wide box.
The final version sits in between. Its height is 85% of a real cube. So my cube isn’t a cube, and it looks better that way.

## The solve is a scramble played backwards
Excalidraw can’t animate, so the drawing tool stops here. Claude rebuilt the same cube as a small web page, with the same angle and colors.
In the first animation, the blocks appeared one by one. It worked, but I wanted a Rubik’s cube.
You don’t need a program that can solve a cube. You start with the finished logo and turn its layers until it’s a mess. Then you play the same turns in reverse. Here are the first three turns from the code.

Each turn says which way the layers spin around, the first layer, the last layer and the direction. My logo uses 14 turns, and the solve takes about 5 seconds.

![rubiks-cube-animation](jh-note-2.png)
