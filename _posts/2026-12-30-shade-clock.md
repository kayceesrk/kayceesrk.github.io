---
layout: post
title: "A walk in the shade"
categories: [OCaml, Vox, Verification, LLM, Geospatial]
excerpt_separator: <!--more-->
---

One of the occupational hazards of working with geospatial data
is that, whatever part of the country you are supposed to be
looking at, you eventually end up looking at your own street.
At least, I do.

At [FP Launchpad](https://fplaunchpad.org/), we've been working with the
[CoreStack team](https://core-stack.org/) on
using geospatial data for [rural decision making](https://docs.core-stack.org/community/know-your-landscape/). Among the more
interesting data sets I came across is a [map of canopy heights](https://registry.opendata.aws/dataforgood-fb-forestsv2/)
put together by Meta and the World Resources Institute from
[satellite imagery](https://arxiv.org/abs/2603.06382). I can, for example, get an estimate of the
height of the trees on my street in Chennai.

Chennai is a rather unfortunate choice of city for someone who
likes to walk. There's precious little I can do about the humidity
or the lack of footpaths. The sun, on the other hand, I can do
something about. At noon I'd happily walk a few hundred metres
extra to take a tree-lined avenue running parallel to a busy main
road. By 4 pm the buildings along the main road may well be shading
the footpath (if there is one).

<!--more-->

I got a coding agent to put together [Shade Clock](https://fplaunchpad.org/shade-clock/)
using the canopy height map and the
[paths](https://wiki.openstreetmap.org/wiki/Tag:highway%3Dfootway) and
[buildings](https://wiki.openstreetmap.org/wiki/Key:building) from
[OpenStreetMap](https://www.openstreetmap.org/#map=15/12.991/80.235).

Here is [the walk from Vivekananda College to Mylapore Temple](https://fplaunchpad.org/shade-clock/?city=chennai&date=2026-12-30&time=12%3A00&from=13.041227561588576%2C80.26465341347514&fromName=Map+pin+%2813.04123%2C+80.26465%29&to=13.033474248353205%2C80.27031945932428&toName=Map+pin+%2813.03347%2C+80.27032%29)
at noon on 30 December. The shortest walk is 1.48 km. Shade
Clock suggests a walk of 1.50 km.

![The shortest and shade-seeking walks from Vivekananda College to Mylapore Temple at noon](/assets/shade-clock-mylapore.png)

*Basemap © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).*

Why does the app say I'd spend between 9 minutes 22 seconds
and 10 minutes 47 seconds in the sun on the second walk?
I don't know exactly how tall the trees and buildings are. So
I compute the shadows twice, with low and high estimates of
their heights. I hold the sun fixed at noon for the entire walk
and sample each stretch of road at regular intervals to see
which bits are in the sun.

Taking the midpoint of each range, I get about 804 seconds in
the sun on the shortest walk and 605 on the suggested one.
An extra 20 metres of walking to save myself about 3 minutes
and 20 seconds in the sun. I'll take that.

With coding agents, I suspect we'll see a proliferation of what
I'd like to call WFM (works for me) apps. It seems perfectly
reasonable to build an app whose entire user base is oneself.

As it happens, the entire user base also works on program
verification. So I got the agent to see how much of Shade Clock
we could verify using [Vox](https://lab.julesjacobs.com/vox/talk/#00-title/0) :-)

Coding agents have made it cheap enough for me to build an app
just to decide which way to walk to the temple. Can they bring
down the cost of formal verification to the point where it's
worth verifying even this app?

Vox is [Jules Jacobs's extension](https://julesjacobs.com/vox/) of
[OxCaml](https://oxcaml.org/) with refinement types. We divide the
map into a grid. For each cell we compute an `int` which is
0 for sun, 1 for possible shade and 2 for shade. I can give
this function the return type
`{k : int | 0 <= k && k <= 2}` and the compiler will check that
it only ever returns one of these three values. Keep this type
in mind.

## Could I do any better?

I've compared two walks. What if there's a third one, a little
longer still, which saves me another five minutes in the sun?

I'm willing to walk up to 35% more than the shortest walk.
The 1.48 km in the screenshot is 1,483.194 metres before
rounding. Multiply by 1.35 and round down to the nearest
millimetre. I can walk 2,002.311 metres. That's half a
kilometre more than Shade Clock suggests.

I've already picked my walk. What I'd like to know now is how
much time I'll have to spend in the sun however cleverly I
choose my walk.

Here's a trick. I get to make up a price for sunshine. Any
positive price will do for the proof, though some give better
bounds than others. Let's try 20 metres for every second in
the sun.

A hundred metres in the shade costs me a hundred metres. At
1.25 m/s, a hundred metres in the sun takes 80 seconds and
hence costs me `100 + 20 × 80 = 1,700` metres.

I can now use [Dijkstra's algorithm](https://www.cs.cornell.edu/courses/cs312/2007sp/lectures/lec26.html)
to find the cheapest walk, including the penalty. For the
moment I'll let it be as long as it likes.

The cheapest walk is 2,095.957 metres long and gets me
573.105 seconds in the sun, going by the midpoints. Its cost is
`2,095.957 + 20 × 573.105 = 13,558.057` metres.

There's a small problem. I can't take it! It's nearly 94 metres
over budget.

But look at what I've learnt. No walk I can take costs less
than 13,558.057 metres. Suppose I could shave 94 metres off the
cheapest walk at the expense of just one more second in the
sun. I'd have saved 94 metres and paid only 20 metres for it.
I'd have found a cheaper walk than the cheapest walk.

So for every 20 metres I shave off, I must spend at least one
more second in the sun. Here are the sums.

```
Distance to shave off   = 2,095.957 - 2,002.311 = 93.646 m
Extra time in the sun  >= 93.646 / 20           =  4.6823 s
Total time in the sun  >= 573.105 + 4.6823      = 577.7873 s
```

The [checker](https://github.com/fplaunchpad/shade-clock/blob/main/city/hybrid/route_rules.ml)
counts whole milliseconds. So every walk within budget gets
at least 577.788 seconds in the sun. Remember the 605 seconds
for the suggested walk? Before rounding, that's 604.556 seconds.
Subtract the two and you get 26.768 seconds.

I was hoping to save another five minutes. Going by the
midpoints, I can save **at most another 27 seconds**. For all
I know, I'm already taking the best walk.

Why 20? I tried [six different penalties](https://github.com/fplaunchpad/shade-clock/blob/c285954541d6d86fabeafeccd8247397cb381c28/city/route_certificate.py#L14).
Each gives me a [lower bound](https://github.com/fplaunchpad/shade-clock/blob/f0792869617604dff87166a85cc79c26a813b698/city/hybrid/route_proofs.ml#L171)
on the time in the sun for *all* walks within budget. For this
trip, 20 gave me the best bound.

## How do I convince you?

Suppose I claim that the shortest path from A to B is 1 km
long. I can show you a path of length 1 km. This only proves
that the shortest path is *at most* 1 km long.

I'll also give you an array `d`, indexed by junctions, with
`d[A] = 0` and `d[B] = 1000`. For every road from `u` to `v`,
check that

```
d[v] <= d[u] + length(u,v)
```

where the lengths are in metres. Pick your favourite path from A
to B and add up the inequalities. The intermediate terms cancel
out and you get that the path is *at least* 1 km long.

Dijkstra's algorithm computes `d` for us anyway. Add the
penalty to the length of each road and run it again. This
time the entry for the temple is 13,558.057 metres. The very
same argument tells us that no walk within budget can cost
less.

I had asked the agent why we couldn't just prove Dijkstra's
algorithm correct once and for all. But where in the proof
did I use the fact that Dijkstra's algorithm computed `d`?
You could have made up the numbers for all I care. What we
prove once and for all is that the checks suffice.

Both the checker and the [proof](https://github.com/fplaunchpad/shade-clock/blob/ef696dbd221d0b1c363605e6f06b74e0ac4ac743/city/hybrid/route_proofs.ml#L66)
are written in Vox. The proof is a recursive function, with
one recursive call per edge in the walk. For kicks,
I got the agent to relax the inequality above by a millimetre.
Vox promptly complained about a walk with a single edge.

## Who checks the checker?

The [certificate](https://github.com/fplaunchpad/shade-clock/blob/main/CERTIFICATE.md)
for the trip to the temple is about 370 KB. It contains the
relevant bit of the road network, the two walks in the
screenshot and three arrays like `d`. Two give lower bounds on
distances from the college and to the temple. The third gives
the lower bound on the cost with the penalty.

Why bother with the first two arrays? If even the shortest
walk via a particular road is over budget, I don't care how
shady it is. The two arrays let you check which roads we can
safely ignore.

Notice that the walk I couldn't take isn't in the file.
To convince you that no walk costs less than 13,558.057 metres,
I don't have to show you one which costs exactly that much.

In my local build I can check the certificate in the browser
and download a copy. This requires trusting the translation
from Vox to [WebAssembly](https://webassembly.org/) and the
[JavaScript](https://github.com/fplaunchpad/shade-clock/blob/main/city/hybrid/certificate.mjs)
which reads the file and does the final arithmetic. I can also
check the file independently with [a little Python program](https://github.com/fplaunchpad/shade-clock/blob/main/verify.py)
which uses just the standard library.

Here's a [fun experiment](https://github.com/fplaunchpad/shade-clock/blob/main/tests/certificate.py).
Delete a road which neither of the two walks takes and update
the checksums in the file. Does the certificate check? It does!
After all, I'm the one who gave you the map. I could have left
out a lovely shaded shortcut.

Give the checker [your own copy of the map](https://github.com/fplaunchpad/shade-clock/blob/main/BUILD.md)
with `--data` and it catches the omission. Which junctions
should it check? Consider the first missing road on a walk
within budget. You got to the start of that road using roads
in my file. So the entry in `d` for that junction, measuring
distance from the college, can't exceed your budget. It suffices
to check all the roads leading out of every such junction.

This check also recomputes the costs using the planner's Python
code. Of course, if the tree on my street has been cut down since the
satellite image was taken, I'm going to be rather annoyed with my
verified program.

## What did we forget to prove?

I've taken the time in the sun on each stretch of road as
given. What about the code which works it out? Here's a bit
of [verification theatre](https://eprint.iacr.org/2026/192).

In the [browser experiment](https://github.com/fplaunchpad/shade-clock/blob/main/city/README.md#browser-shade-pilot),
the server sends a small rectangle cut out of the height map.
As I move the time slider the browser recomputes the shadows
using Vox compiled to WebAssembly. What about the building just
outside the rectangle? Given a bound on its height and the
position of the sun, I can work out how far its shadow extends.

We had a [proof](https://github.com/fplaunchpad/shade-clock/blob/f0792869617604dff87166a85cc79c26a813b698/city/hybrid/shade_proofs.ml#L73)
that cropping the map with a sufficiently large margin preserved
the answer. Another coding agent tried a few things.
Change a `>=` to a `>` in the shadow computation. Forget to account for
the fourth sample when adding up the time in the sun. All the
proofs went through!

Remember `{k : int | 0 <= k && k <= 2}`? A perfectly good way
of satisfying it is to always return 0. Sunny everywhere in
Chennai. We'd proved
a theorem about a model of the computation and asked very
little of the [code that actually ran](https://github.com/fplaunchpad/shade-clock/blob/f0792869617604dff87166a85cc79c26a813b698/city/hybrid/shade_kernel.ml).

The [type](https://github.com/fplaunchpad/shade-clock/blob/main/city/hybrid/shade_kernel.ml)
now says *when* to return each value. For instance, we return
2 if and only if, even with the lower height estimates, the ray
from the cell towards the sun hits an obstacle in the grid.

We prove that the function which computes the shade at each
cell gives the same answer on the full map and on the smaller
rectangle with the requisite margin. The
[checks](https://github.com/fplaunchpad/shade-clock/blob/ef696dbd221d0b1c363605e6f06b74e0ac4ac743/city/hybrid/shade_kernel.ml#L222)
on the heights, the margin on both axes and the displacement of
each shadow are also verified. I trust the server to send me a
faithful copy of the patch, the JavaScript to work out the sun's
position and OCaml's `Iarray.init` to put each answer in the
right place in the array.

We also prove that the program returns the sums of the lower
and upper bounds on the time in the sun over *all* the samples. The [build](https://github.com/fplaunchpad/shade-clock/blob/main/city/hybrid/reject_mutations.py)
checks that Vox complains about the bugs above.

Was it worth verifying a WFM app? I learnt enough to justify
the detour. I could afford to have the agent prove the
wrong theorem and then go back and prove the one I wanted.
The most useful thing an agent did was to introduce a few bugs.

We're exploring a related question in
[corestack-verified](https://github.com/fplaunchpad/corestack-verified).
For each bug we fix in the [CoreStack backend](https://github.com/fplaunchpad/core-stack-backend),
can we rule out the whole class of bugs? But that's for a
separate post.

There's one more thing about my street. Suppose both walks
start with the same stretch up to the junction. I may be quite
uncertain how much shade there is on my street. If I spend
the same time on it on both walks, this uncertainty ought to
contribute *precisely zero* to the difference in exposure. We
[prove this in Vox](https://github.com/fplaunchpad/shade-clock/blob/main/city/hybrid/shade_proofs.ml)
by subtracting the times spent in each cell before working out
the bounds on the sum. The [app](https://github.com/fplaunchpad/shade-clock/blob/main/city/hybrid/worker.mjs)
then allows a microsecond on either side per sample for rounding.

Can we exploit the same observation when comparing my walk with
*all* the other walks I could have taken?

The [code](https://github.com/fplaunchpad/shade-clock) and
[build instructions](https://github.com/fplaunchpad/shade-clock/blob/main/BUILD.md)
are on GitHub.
