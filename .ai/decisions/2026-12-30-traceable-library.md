# Everyday use, control and traceability

2026-12-30 · Everyday use and control accepted. Traceable deferred after
reviewing the risk of library growth. The original proposal was

> 知らなくても使える。知っていれば制御できる。必要ならば根拠や経路が追える。

People should be able to start with a familiar input and refine the same
calculation as their needs grow. Apply these questions when reviewing calculations, APIs, examples and documentation.

1. **知らなくても使える。** What is the shortest useful call? Give it
   sensible defaults and show what the result means, including units and
   important limits. Keep optional data and diagnostics off the ordinary path.
2. **知っていれば制御できる。** Which choices affect this result? Let
   callers change a relevant model, input or correction independently and
   state what happens when required data is unavailable. Show the effect
   by varying one choice on the same example.

## Open question · Traceable

Keep this proposal for future evaluation. It is optional for design reviews
and has no release target. First assess what documentation and worked
examples can explain. Before adopting runtime support, weigh the remaining
benefit against bundle size, execution cost and maintenance.

**必要ならば根拠や経路が追える。** Can someone explain this result?
For the **basis**, identify the model, data source, assumptions, validity
   and supporting evidence. For the **path**, identify the inputs, defaults,
   transformations, corrections and fallbacks actually used. Preserve that
   information across adapters. Document any step that cannot yet be verified.

For example, a sidereal angle computed with UT1−UTC equal to zero may use
the default approximation or a supplied measurement of zero. The number
alone cannot distinguish them. A worked example can show where the value
came from and how UTC became UT1 before evaluating the rotation model.
A future experiment could test whether exposing the selected branch on
demand adds value while preserving the numerical result.

The dedicated
[semantic trace experiment](../plans/2026-09-25-traceable-experiment-architecture.md)
remains subject to its [separate release decision](2026-09-27-traceable-release-separation.md).
No public trace format or release date is committed.
