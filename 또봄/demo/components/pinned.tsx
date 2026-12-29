// 화면을 내려도 하단 메뉴(높이 4.5rem과 테두리 2px) 바로 위에 늘 떠 있는 자리. 선과 그림자로 위의 내용과 나눈다.
export const Pinned = ({ children }: { children: React.ReactNode }) => (
  <div className="sticky bottom-[calc(4.5rem+2px+env(safe-area-inset-bottom))] z-[5] -mx-5 mt-auto border-t-2 border-wheat bg-white px-5 py-2.5 shadow-[0_-6px_14px_rgb(84_80_69_/_.18)]">{children}</div>
);
