# Experimental T13 · Continuity

The insertion below is the exact change to the first T13 variable value. Every other module, order and preset setting retains the original content. The second macro that defines the normal tracker template remains byte-identical.

Original SHA-256: `4328945323c2bb3f31a1990d41b58578ed99a30e64fbb5e789a5397e8b5537d3`.
Experimental JSON SHA-256: `23734e1e25481a2d4760f6cace3fc234658b1500c968c533b1961a10eb340692`.

Insert after `Empty tag: obs_memory.`, before the closing braces of `obs_t_continuity`.

```diff
+Each individual Continuity record must have its own complete <obs_memory> opening and </obs_memory> closing wrapper. For multiple records, repeat the entire block. Never place multiple Fact/Source/Relevance groups inside one wrapper. These are formatting examples only. Replace every placeholder with a distinct established fact and its evidence, and never copy the examples into the scene or treat them as state.
+
+<obs_memory>
+Fact: [first established fact]
+Source: [first evidence source]
+Relevance: [first concrete implication]
+</obs_memory>
+
+<obs_memory>
+Fact: [second established fact]
+Source: [second evidence source]
+Relevance: [second concrete implication]
+</obs_memory>
```
