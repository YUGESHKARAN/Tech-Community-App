export const DiscussionFormSkeleton = ({ isEditing = false }) => {
  return (
    <div className="flex flex-col gap-6 animate-pulse">
      {/* ─────────────────────────────────────
          Header
      ───────────────────────────────────── */}
      {isEditing && (
        <div className="h-5 w-32 rounded-md bg-white/[0.06]" />
      )}

      {/* ─────────────────────────────────────
          Category
      ───────────────────────────────────── */}
      <div>
        <div className="h-3 w-16 rounded bg-white/[0.06] mb-2.5" />

        <div className="w-full  h-11 rounded-lg md:rounded-xl bg-white/[0.035] border border-[#1e293b] flex items-center justify-between px-4">
          <div className="h-3 w-24 rounded bg-white/[0.07]" />
          <div className="h-3 w-3 rounded bg-white/[0.06]" />
        </div>
      </div>

      {/* ─────────────────────────────────────
          Title
      ───────────────────────────────────── */}
      <div>
        <div className="h-3 w-14 rounded bg-white/[0.06] mb-2.5" />

        <div className="w-full h-11 md:h-12 rounded-lg md:rounded-xl bg-white/[0.035] border border-[#1e293b] px-4 flex items-center">
          <div className="h-3 w-[65%] rounded bg-white/[0.06]" />
        </div>

        <div className="flex justify-end mt-1.5">
          <div className="h-2.5 w-14 rounded bg-white/[0.04]" />
        </div>
      </div>

      {/* ─────────────────────────────────────
          Body / Markdown Editor
      ───────────────────────────────────── */}
      <div>
        <div className="h-3 w-12 rounded bg-white/[0.06] mb-2.5" />

        <div className="rounded-lg md:rounded-xl border border-[#1e293b] bg-white/[0.025] overflow-hidden">
          {/* Toolbar */}
          <div className="h-10 md:h-11 border-b border-white/[0.05] px-3 flex items-center gap-2">
            {[1, 2, 3, 4, 5, 6, 7].map((item) => (
              <div
                key={item}
                className={`h-5 rounded bg-white/[0.05] ${
                  item === 3 ? "w-10" : "w-6"
                }`}
              />
            ))}
          </div>

          {/* Editor area */}
          <div className="p-4 md:p-5 space-y-3 min-h-[180px] md:min-h-[220px]">
            <div className="h-3 w-[88%] rounded bg-white/[0.055]" />
            <div className="h-3 w-[76%] rounded bg-white/[0.045]" />
            <div className="h-3 w-[91%] rounded bg-white/[0.05]" />
            <div className="h-3 w-[60%] rounded bg-white/[0.04]" />
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────
          Tags
      ───────────────────────────────────── */}
      <div>
        <div className="flex items-center gap-2 mb-2.5">
          <div className="h-3 w-3 rounded bg-white/[0.06]" />
          <div className="h-3 w-10 rounded bg-white/[0.06]" />
          <div className="h-2.5 w-20 rounded bg-white/[0.035]" />
        </div>

        <div className="w-full h-10 md:h-11 rounded-lg md:rounded-xl border border-[#1e293b] bg-white/[0.025] px-3 flex items-center gap-2">
          <div className="h-5 w-16 rounded-md bg-white/[0.055]" />
          <div className="h-5 w-20 rounded-md bg-white/[0.045]" />
          <div className="h-3 w-20 rounded bg-white/[0.035] ml-auto" />
        </div>
      </div>

      {/* ─────────────────────────────────────
          Linked Post
      ───────────────────────────────────── */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 rounded bg-white/[0.06]" />
            <div className="h-3 w-20 rounded bg-white/[0.06]" />
            <div className="h-2.5 w-16 rounded bg-white/[0.035]" />
          </div>

          <div className="h-3 w-20 rounded bg-white/[0.045]" />
        </div>

        <div className="flex items-center gap-3 px-4 py-3 rounded-lg md:rounded-xl border border-[#1e293b] bg-white/[0.025]">
          <div className="w-10 h-10 rounded-lg bg-white/[0.055] shrink-0" />

          <div className="flex-1 space-y-2">
            <div className="h-3 w-[55%] rounded bg-white/[0.06]" />
            <div className="h-2.5 w-[35%] rounded bg-white/[0.035]" />
          </div>

          <div className="h-3 w-3 rounded bg-white/[0.045]" />
        </div>
      </div>

      {/* ─────────────────────────────────────
          Bottom Actions
      ───────────────────────────────────── */}
      <div className="flex items-center justify-between pt-4 border-t border-white/5">
        <div className="h-3 w-12 rounded bg-white/[0.045]" />

        <div className="h-10 w-32 md:w-36 rounded-xl bg-white/[0.07]" />
      </div>
    </div>
  );
};