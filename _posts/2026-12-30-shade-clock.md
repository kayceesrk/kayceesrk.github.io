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

I got a coding agent to put together [Shade Clock](https://shade-clock.kc-7c7.workers.dev/)
using the canopy height map and the
[paths](https://wiki.openstreetmap.org/wiki/Tag:highway%3Dfootway) and
[buildings](https://wiki.openstreetmap.org/wiki/Key:building) from
[OpenStreetMap](https://www.openstreetmap.org/#map=15/12.991/80.235).

Here is [the walk from Vivekananda College to Mylapore Temple](https://shade-clock.kc-7c7.workers.dev/?city=chennai&date=2026-12-30&time=12%3A00&from=13.041227561588576%2C80.26465341347514&fromName=Map+pin+%2813.04123%2C+80.26465%29&to=13.033474248353205%2C80.27031945932428&toName=Map+pin+%2813.03347%2C+80.27032%29)
at noon on 30 December. I'd have to walk an extra 20 metres to
save myself about 3 minutes and 20 seconds in the sun. I'll take that.

![The shortest and shade-seeking walks from Vivekananda College to Mylapore Temple at noon](/assets/shade-clock-mylapore.png)

*Basemap © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).*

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

We've been thinking about this in the context of the
[CoreStack backend](https://github.com/fplaunchpad/core-stack-backend).
The agent has found a whole bunch of potential bugs which we're
yet to triage. For each bug that we do end up fixing, I'd like
to know what it would take to make it impossible to write that
particular class of buggy programs. This is what we're exploring
in [corestack-verified](https://github.com/fplaunchpad/corestack-verified).
But that's for a separate post.

Vox is [Jules Jacobs's extension](https://julesjacobs.com/vox/) of
[OxCaml](https://oxcaml.org/) with refinement types.
For instance, for each point on the map, we compute an `int`
which is 0 for sun, 1 for possible shade and 2 for shade. In Vox
I can write the return type as `{k : int | 0 <= k && k <= 2}`
and the compiler will check that the function only ever returns
one of these three values. Keep this type in mind.

## What did we prove?

So how much of this is
[verification theatre](https://eprint.iacr.org/2026/192)?

Could I do much better by taking yet another route to the temple?
Suppose I'm willing to walk up to 35% more than the shortest path.
That gives me just over 2 km to play with.

For each stretch of road, let's fix the time spent in the sun to
the midpoint of the two estimates we get by varying the heights of
the trees and buildings. The suggested walk gets me about 10 minutes
and 5 seconds in the sun. The best I could hope to save by taking
*any* other walk within my budget is another 27 seconds.

How does one check this? Consider the simpler problem of convincing
you that the shortest path from A to B is 1 km long. I can show
you a path of length 1 km. This only proves that the shortest path
is *at most* 1 km long.

I'll also give you an array `d`, indexed by vertices, with `d[A] = 0`
and `d[B] = 1000`. For every edge from `u` to `v`, check that

```
d[v] <= d[u] + length(u,v)
```

where the lengths are in metres. Pick your favourite path from A
to B and add up the inequalities. The intermediate terms cancel
out and you get that the path is *at least* 1 km long. Where do I
get `d` from? [Dijkstra's algorithm](https://www.cs.cornell.edu/courses/cs312/2007sp/lectures/lec26.html) computes it anyway.

Why not prove Dijkstra's algorithm correct once and for all?
Notice that I haven't used Dijkstra's algorithm anywhere in the
proof. You could have made up the numbers for all I care. What
we prove once and for all is that the checks suffice.

Both the [checker](https://github.com/fplaunchpad/shade-clock/blob/main/city/hybrid/route_rules.ml)
and the [proof](https://github.com/fplaunchpad/shade-clock/blob/ef696dbd221d0b1c363605e6f06b74e0ac4ac743/city/hybrid/route_proofs.ml#L66)
are written in Vox. The proof is a recursive OCaml function.
The induction is on the number of edges in the walk. For kicks,
I got the agent to relax the inequality above by a millimetre.
Vox promptly complained about a walk with a single edge.

What about the shade? Let `D` be the distance walked in millimetres
and `t` the time spent in the sun in milliseconds. We run Dijkstra's
algorithm six times, minimising `8 * D + k * t` for six different
values of `k`. Each run gives us a [lower bound](https://github.com/fplaunchpad/shade-clock/blob/f0792869617604dff87166a85cc79c26a813b698/city/hybrid/route_proofs.ml#L171)
on this sum for *any* walk. Since I've told you how far I'm willing
to walk, you can work out a lower bound on `t`. We take the best
of the six bounds. For the walk to the temple,
this works out to 577.788 seconds. Subtract this from the 604.556
seconds for the suggested walk and you get the 27 seconds above.

## Who checks the checker?

The [certificate](https://github.com/fplaunchpad/shade-clock/blob/main/CERTIFICATE.md)
for the walk to the temple is about 370 KB. In my local build I
can ask the browser to check it and download a copy.
This requires trusting the translation from Vox to
[WebAssembly](https://webassembly.org/) and the
[JavaScript](https://github.com/fplaunchpad/shade-clock/blob/main/city/hybrid/certificate.mjs)
which reads the certificate and does the final arithmetic. Or
you can check the same file with [a little Python program](https://github.com/fplaunchpad/shade-clock/blob/main/verify.py)
which uses just the standard library.

Here's a [fun experiment](https://github.com/fplaunchpad/shade-clock/blob/main/tests/certificate.py).
Delete a road which neither walk takes, fix up the indices and
recompute the hashes. Does the certificate check? It does!

With a separate copy of the [map data](https://github.com/fplaunchpad/shade-clock/blob/main/BUILD.md),
try again with `--data`. This catches the missing road. It suffices
to check all the roads leading out of junctions with `d` within
budget. Why? Consider the first missing road on a walk you could
have taken.

This check recomputes the costs using the planner's Python code.
Of course, if the tree on my street has been cut down since the
satellite image was taken, I'm going to be rather annoyed with my
verified program.

## What did we forget to prove?

In the [browser experiment](https://github.com/fplaunchpad/shade-clock/blob/main/city/README.md#browser-shade-pilot),
the server sends a small patch of the height map. As I move the
time slider the browser recomputes the shadows using Vox compiled
to WebAssembly. How big a patch do I need? Given a bound on the
heights of the trees and buildings and the position of the sun,
I can work out how far the longest shadow extends.

We had a [proof](https://github.com/fplaunchpad/shade-clock/blob/f0792869617604dff87166a85cc79c26a813b698/city/hybrid/shade_proofs.ml#L73)
that cropping the map with a sufficiently large margin preserved
the answer. An agent working on CoreStack tried a few things.
Change a `>=` to a `>` in the shadow computation. Forget to account for
the fourth sample when adding up the time in the sun. All the
proofs went through!

Remember the refinement type I gave you earlier? A perfectly
good way of satisfying it is to always return 0. We'd proved
a theorem about a model of the computation and asked very
little of the [code that actually ran](https://github.com/fplaunchpad/shade-clock/blob/f0792869617604dff87166a85cc79c26a813b698/city/hybrid/shade_kernel.ml).

The [type](https://github.com/fplaunchpad/shade-clock/blob/main/city/hybrid/shade_kernel.ml)
now says *when* to return each of the three values. We prove that
the function passed to `Iarray.init` gives the same answer on the
full map and on an exact crop, for each pixel of interest. The
[checks](https://github.com/fplaunchpad/shade-clock/blob/ef696dbd221d0b1c363605e6f06b74e0ac4ac743/city/hybrid/shade_kernel.ml#L222)
on the heights, the margin on both axes and the displacement of
each shadow are also verified. I trust the server to send me a
faithful copy of the patch, the JavaScript to work out the sun's
position and `Iarray.init` to put the answer in the right place.

We also prove that the two exposure bounds returned by the
program are exactly the sums of the corresponding bounds for
*each* sample. The [build](https://github.com/fplaunchpad/shade-clock/blob/main/city/hybrid/reject_mutations.py)
checks that Vox complains about the bugs above.

One last observation. Suppose both walks start with a walk down
my street up to the junction. I may be quite uncertain how much
shade there is on my street. If I spend the same time on it
on both walks, this uncertainty ought to contribute *precisely
zero* to the difference in the two sums. We
[prove this in Vox](https://github.com/fplaunchpad/shade-clock/blob/main/city/hybrid/shade_proofs.ml)
by subtracting the times spent in each cell before working out
the bounds on the sum. The [app](https://github.com/fplaunchpad/shade-clock/blob/main/city/hybrid/worker.mjs)
then allows a microsecond on either side per sample for rounding.

Can we exploit the same observation when comparing my walk with
*all* the other walks I could have taken?

The [code](https://github.com/fplaunchpad/shade-clock) and
[build instructions](https://github.com/fplaunchpad/shade-clock/blob/main/BUILD.md)
are on GitHub.
