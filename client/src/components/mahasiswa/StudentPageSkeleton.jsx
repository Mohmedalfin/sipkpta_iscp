import { ListSkeleton } from '../common/TableSkeletonRows.jsx';

export function StudentSkeleton({ label, children }) {
  return (
    <div role="status" aria-label={label} className="space-y-6 motion-safe:animate-pulse">
      {children}
    </div>
  );
}

function Block({ className }) {
  return <div aria-hidden="true" className={'max-w-full rounded-xl bg-subtle ' + className} />;
}

function GuidanceProgressBlocks() {
  return (
    <div aria-hidden="true" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {Array.from({ length: 4 }, (_, index) => <Block key={index} className="h-20 sm:h-24" />)}
    </div>
  );
}

const sections = {
  pengajuan: (
    <>
      <Block className="h-28" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <Block className="h-60" />
          <Block className="h-48" />
        </div>
        <Block className="h-80 lg:col-span-4" />
      </div>
    </>
  ),
  profil: (
    <>
      <Block className="h-16" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-4">
          <Block className="h-64" />
          <Block className="h-44" />
        </div>
        <div className="space-y-6 lg:col-span-8">
          <Block className="h-60" />
          <Block className="h-64" />
        </div>
      </div>
    </>
  ),
  dokumen: (
    <>
      <Block className="h-44" />
      <div className="space-y-3 py-3">
        <Block className="mb-5 h-4 w-48" />
        {Array.from({ length: 6 }, (_, index) => <Block key={index} className="h-14" />)}
      </div>
    </>
  ),
  bimbingan: (
    <>
      <GuidanceProgressBlocks />
      <ListSkeleton columns={7} bare />
    </>
  ),
};

export function StudentGuidanceSkeleton() {
  return (
    <StudentSkeleton label="Memuat informasi bimbingan">
      {sections.bimbingan}
    </StudentSkeleton>
  );
}

export default function StudentPageSkeleton({ page, label, header }) {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 2xl:max-w-screen-2xl">
      {header}
      <StudentSkeleton label={label}>
        {!header && (
          <div className="space-y-2 border-b border-line pb-5">
            <Block className="h-3 w-32" />
            <Block className="h-7 w-64" />
            <Block className="h-4 w-96" />
          </div>
        )}
        {sections[page]}
      </StudentSkeleton>
    </div>
  );
}
