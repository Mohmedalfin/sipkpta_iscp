import { StudentSkeleton } from '../StudentPageSkeleton.jsx';

const block = 'rounded-2xl border border-line bg-subtle';

export default function DashboardLoading() {
  return (
    <StudentSkeleton label="Memuat dashboard mahasiswa">
      <div aria-hidden="true" className="grid grid-cols-12 gap-3.5 @min-[900px]/dashboard:gap-4">
        <div className={block + ' col-span-12 h-48'} />
        <div className="col-span-12 grid gap-3 @min-[420px]/dashboard:grid-cols-2 @min-[660px]/dashboard:grid-cols-3">
          <div className={block + ' h-32'} />
          <div className={block + ' h-32'} />
          <div className={block + ' h-32 @min-[420px]/dashboard:col-span-2 @min-[660px]/dashboard:col-span-1'} />
        </div>
        <div className={block + ' col-span-12 h-44 @min-[840px]/dashboard:col-span-9'} />
        <div className={block + ' col-span-12 h-44 @min-[840px]/dashboard:col-span-3'} />
        <div className={block + ' col-span-12 h-40 @min-[900px]/dashboard:col-span-6'} />
        <div className={block + ' col-span-12 h-40 @min-[900px]/dashboard:col-span-6'} />
      </div>
    </StudentSkeleton>
  );
}
