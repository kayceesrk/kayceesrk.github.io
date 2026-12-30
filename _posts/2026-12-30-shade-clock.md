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

Vox is [Jules Jacobs's extension](https://julesjacobs.com/vox/) of
[OxCaml](https://oxcaml.org/) with refinement types. For each cell
of the map, we compute an `int` which is 0 for sun, 1 for possible
shade and 2 for shade. In Vox I can write the return type as
`{k : int | 0 <= k && k <= 2}` and the compiler will check that
the function only ever returns one of these three values. Keep
this type in mind.

## What did we prove?

Could I save another half a minute in the sun on my way to the
temple? Suppose I'm willing to walk up to 35% more than the
shortest path. That gives me just over 2 km to play with.

According to our model, I can save **at most another 27 seconds**
by taking *any* other walk within budget. Can I actually save
those 27 seconds? I don't know. I may well be taking the best
route already.

I should qualify this rather precise statement about the weather
in Mylapore. We sample each stretch of road at regular intervals
and work out which samples are in the sun at noon. Since we don't
know exactly how tall the trees and buildings are, we do this
twice, with low and high estimates of their heights. We take the
average of the two estimates of time in the sun for each stretch.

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

Now change the cost of a walk to `8 * D + w * t`, where `D` is
the distance in millimetres and `t` the time in the sun in
milliseconds. The larger the positive weight `w`,
the more expensive it is to walk in the sun. Run Dijkstra
again. The same argument gives us a [lower bound](https://github.com/fplaunchpad/shade-clock/blob/f0792869617604dff87166a85cc79c26a813b698/city/hybrid/route_proofs.ml#L171)
`L` on this cost.

Even if I use up my entire distance budget `B`, the first term
can account for at most `8 * B`. The rest has to come from
walking in the sun!

```
8 * D + w * t >= L
        w * t >= L - 8 * B
            t >= (L - 8 * B) / w
```

Any one weight will do for the proof. Some give much better
bounds than others. We try [six weights](https://github.com/fplaunchpad/shade-clock/blob/c285954541d6d86fabeafeccd8247397cb381c28/city/route_certificate.py#L14)
and keep the best bound. (The smallest penalty is 5/8 of a
millimetre per millisecond in the sun. Multiplying through by
8 lets us work with integers.)

Every walk to the temple within budget gets at least 577.788
seconds of sun. Mine gets 604.556. The difference is 26.768
seconds.

## Who checks the checker?

The [certificate](https://github.com/fplaunchpad/shade-clock/blob/main/CERTIFICATE.md)
is a 370 KB file containing the relevant bit of the road network,
the two walks and three arrays. Two give distance bounds from
the college and to the temple. The third is the `d` array for
the weight that gave us the best bound.

In my local build I can ask the browser to check the certificate
and download a copy. I'd have to trust the translation from Vox
to [WebAssembly](https://webassembly.org/) and the
[JavaScript](https://github.com/fplaunchpad/shade-clock/blob/main/city/hybrid/certificate.mjs)
which reads the file and does the final arithmetic. Or you can
check it yourself with [a little Python program](https://github.com/fplaunchpad/shade-clock/blob/main/verify.py)
which uses just the standard library.

Here's a [fun experiment](https://github.com/fplaunchpad/shade-clock/blob/main/tests/certificate.py).
Delete a road which neither walk takes and update the file,
including its checksums. Does the certificate check? It does!
After all, I'm the one who gave you the map. I could have left
out a lovely shaded shortcut.

Give the checker [your own copy of the map](https://github.com/fplaunchpad/shade-clock/blob/main/BUILD.md)
with `--data` and it catches the omission. It checks all the roads
leading out of junctions whose distance label is within budget.
To see why this suffices, consider the first missing road on a
walk within budget. You got to the start of that road using
roads in my file. So by the very same argument as before, the
distance label there can't exceed your budget.

This check also recomputes the costs using the planner's Python
code. Of course, if the tree on my street has been cut down since the
satellite image was taken, I'm going to be rather annoyed with my
verified program.

## What did we forget to prove?

So how much of this is [verification theatre](https://eprint.iacr.org/2026/192)?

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

Remember the refinement type I gave you earlier? A perfectly
good way of satisfying it is to always return 0. We'd proved
a theorem about a model of the computation and asked very
little of the [code that actually ran](https://github.com/fplaunchpad/shade-clock/blob/f0792869617604dff87166a85cc79c26a813b698/city/hybrid/shade_kernel.ml).

The [type](https://github.com/fplaunchpad/shade-clock/blob/main/city/hybrid/shade_kernel.ml)
now says *when* to return each of the three values. We prove that
the function passed to `Iarray.init` gives the same answer on the
full map and on the smaller rectangle, for each cell of interest. The
[checks](https://github.com/fplaunchpad/shade-clock/blob/ef696dbd221d0b1c363605e6f06b74e0ac4ac743/city/hybrid/shade_kernel.ml#L222)
on the heights, the margin on both axes and the displacement of
each shadow are also verified. I trust the server to send me a
faithful copy of the patch, the JavaScript to work out the sun's
position and `Iarray.init` to put the answer in the right place.

We also prove that the two exposure bounds returned by the
program are exactly the sums of the corresponding bounds for
*each* sample. The [build](https://github.com/fplaunchpad/shade-clock/blob/main/city/hybrid/reject_mutations.py)
checks that Vox complains about the bugs above.

Was it worth verifying a WFM app? I learnt enough to justify
the detour. I could afford to have the agent prove the
wrong theorem and then go back and prove the one I wanted.
The most useful thing an agent did was to introduce a few bugs.

We've been thinking about this in the context of the
[CoreStack backend](https://github.com/fplaunchpad/core-stack-backend).
An agent has turned up a whole bunch of potential bugs which
we're yet to triage. For each one we fix, we'd like to rule out
the whole class of bugs. That's what we're exploring in
[corestack-verified](https://github.com/fplaunchpad/corestack-verified).
But that's for a separate post.

One last observation. Suppose both walks start with a walk down
my street up to the junction. I may be quite uncertain how much
shade there is on my street. If I spend the same time on it
on both walks, this uncertainty ought to contribute *precisely
zero* to the difference in exposure. We
[prove this in Vox](https://github.com/fplaunchpad/shade-clock/blob/main/city/hybrid/shade_proofs.ml)
by subtracting the times spent in each cell before working out
the bounds on the sum. The [app](https://github.com/fplaunchpad/shade-clock/blob/main/city/hybrid/worker.mjs)
then allows a microsecond on either side per sample for rounding.

Can we exploit the same observation when comparing my walk with
*all* the other walks I could have taken?

The [code](https://github.com/fplaunchpad/shade-clock) and
[build instructions](https://github.com/fplaunchpad/shade-clock/blob/main/BUILD.md)
are on GitHub.
