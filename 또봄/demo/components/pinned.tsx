// 화면을 내려도 하단 메뉴(높이 4.5rem) 바로 위에 늘 떠 있는 자리. 그림자로 위의 내용과 나눈다. 메뉴의 둥근 모서리(1.5rem) 뒤까지 같은 색을 잇는다.
export const Pinned = ({ children }: { children: React.ReactNode }) => (
  <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-[5] -mx-5 mt-auto bg-white px-5 py-2.5 shadow-[0_-6px_14px_rgb(84_80_69_/_.18)] after:absolute after:inset-x-0 after:top-full after:h-6 after:bg-white">{children}</div>
);
