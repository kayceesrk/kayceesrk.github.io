---
layout: post
title: "A walk in the shade"
date: 2026-12-30 17:00 +0530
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

Now, Chennai is a rather unfortunate choice of city for someone
who likes to walk. There isn't much I can do about the humidity
or the general lack of footpaths. The sun, on the other hand,
I can do something about. Quite often, a street away from a busy
main road, there's a lovely tree-lined avenue running parallel
to it. At noon I'd happily walk a few hundred metres extra to
take that road. By 4 pm the buildings along the main road may
well be shading the footpath (if there is one), in which case
I might as well take the shorter route.

<!--more-->

I got a coding agent to put together [Shade Clock](https://shade-clock.kc-7c7.workers.dev/)
using the canopy height map and the
[paths](https://wiki.openstreetmap.org/wiki/Tag:highway%3Dfootway) and
[buildings](https://wiki.openstreetmap.org/wiki/Key:building) from
[OpenStreetMap](https://www.openstreetmap.org/#map=15/12.991/80.235).

Here is [the walk from Vivekananda College to Mylapore Temple](https://shade-clock.kc-7c7.workers.dev/?city=chennai&date=2026-12-30&time=12%3A00&from=13.041227561588576%2C80.26465341347514&fromName=Map+pin+%2813.04123%2C+80.26465%29&to=13.033474248353205%2C80.27031945932428&toName=Map+pin+%2813.03347%2C+80.27032%29)
at noon on 30 December. I'd have to walk an extra 20 metres to
save myself about three minutes in the sun. I'll take that :-)

![The shortest and shade-seeking walks from Vivekananda College to Mylapore Temple at noon](/assets/shade-clock-mylapore.png)

*Basemap © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).*

With coding agents, I suspect we'll see a proliferation of what
I'd like to call WFM (works for me) apps. It seems perfectly
reasonable to build an app whose entire user base is oneself.

Would I have spent the time to formally verify such an app? I
wouldn't have spent the time to *build* the app in the first
place :-)

I'm only half joking. For much of the software we'd like to verify,
it has been hard to justify the cost. What if the additional cost
of verification came down to a small constant?

We've been thinking about this in the context of the
[CoreStack backend](https://github.com/fplaunchpad/core-stack-backend).
The agent has found a whole bunch of potential bugs which we're
yet to triage. For each bug that we do end up fixing, I'd like
to know what it would take to make it impossible to write that
particular class of buggy programs. This is what we're exploring
in [corestack-verified](https://github.com/fplaunchpad/corestack-verified).
But that's for a separate post.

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

I had asked the agent why we couldn't just prove Dijkstra's
algorithm correct once and for all. But notice that I haven't
used the fact that `d` was computed by Dijkstra's algorithm
anywhere in the proof. You could have made up the numbers for
all I care. As long as the checks pass, we're done. What we
prove once and for all is that the checks suffice. We run the
checker each time we ask for a certificate.

The [checker](https://github.com/fplaunchpad/shade-clock/blob/f0792869617604dff87166a85cc79c26a813b698/city/hybrid/route_rules.ml) is written in
[Vox](https://github.com/julesjacobs/oxcaml/tree/vox), an extension
of [OxCaml](https://oxcaml.org/) with refinement types. The
[proof](https://github.com/fplaunchpad/shade-clock/blob/f0792869617604dff87166a85cc79c26a813b698/city/hybrid/route_proofs.ml#L66) is a recursive OCaml function.
The induction is on the number of edges in the walk. For kicks,
I got the agent to relax the inequality above by a millimetre.
Vox promptly complained about a walk with a single edge :-)

What about the shade? Let `D` be the distance walked in millimetres
and `t` the time spent in the sun in milliseconds. We run Dijkstra's
algorithm six times, minimising `8 * D + k * t` for six different
values of `k`. Each run gives us a [lower bound](https://github.com/fplaunchpad/shade-clock/blob/f0792869617604dff87166a85cc79c26a813b698/city/hybrid/route_proofs.ml#L171)
on this sum for *any* walk. Since I've told you how far I'm willing
to walk, you can work out a lower bound on `t`. We take the best
of the six bounds. For the walk to the temple,
this works out to 577.788 seconds. Subtract this from the 604.556
seconds for the suggested walk and you get the 27 seconds above.

We initially did the proof in
[Lean](https://lean-lang.org/). I was curious whether we could do
the whole thing in Vox. One of the things that Vox had trouble
with was the product `k * t`. Why was I asking it to reason about
an arbitrary `k`? The only values we use are 5, 10, 20, 40, 80
and 160. A [case split on `k`](https://github.com/fplaunchpad/shade-clock/blob/f0792869617604dff87166a85cc79c26a813b698/city/hybrid/route_rules.ml#L31) and
we're back in the comfortable world of linear integer arithmetic.
The [proofs](https://github.com/fplaunchpad/shade-clock/blob/f0792869617604dff87166a85cc79c26a813b698/city/hybrid/route_proofs.ml#L214) are now entirely in Vox.

The building across the road may well cast a shadow on my street.
What about the one two streets away? Given an upper bound on the
heights and the position of the sun, we can bound the length of
the longest shadow. If we leave that much of a margin around the
walks, we can [safely crop the map](https://github.com/fplaunchpad/shade-clock/blob/f0792869617604dff87166a85cc79c26a813b698/city/hybrid/shade_proofs.ml#L73).

In the [browser experiment](https://github.com/fplaunchpad/shade-clock/blob/f0792869617604dff87166a85cc79c26a813b698/city/README.md#browser-shade-pilot),
the server sends along this patch of height data with the two
walks. We've compiled the [Vox code that computes the shadows](https://github.com/fplaunchpad/shade-clock/blob/f0792869617604dff87166a85cc79c26a813b698/city/hybrid/shade_kernel.ml)
to WebAssembly. As I move the slider, the browser recomputes the
shadows and the time I'd spend in the sun on each of the two
walks. Finding a new walk and checking the route certificate
happen on the server.

Of course, if the tree on my street has been cut down since the
satellite image was taken, I'm going to be rather annoyed with my
verified program. We take the graph and the costs on the edges
computed by the Python program as given. We also trust the code
which reads in the certificate and puts together the six results.

But suppose both walks involve walking down my street up to the
junction. How much shade I get on this stretch makes no difference
to which walk I should take. We've [formalised this observation in
Vox](https://github.com/fplaunchpad/shade-clock/blob/f0792869617604dff87166a85cc79c26a813b698/city/hybrid/shade_proofs.ml#L7)
to account for uncertainty in the tree heights when comparing two
given walks. Can we do the same when comparing my walk with *all*
the other walks I could have taken?

The [code](https://github.com/fplaunchpad/shade-clock) and
[build instructions](https://github.com/fplaunchpad/shade-clock/blob/main/BUILD.md)
are on GitHub.
