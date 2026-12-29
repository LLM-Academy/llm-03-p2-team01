import { HELP } from "@/lib/options";

export function HelpCard({ help }: { help: "109" | "119" | "both" }) {
  if (help === "both") return <><HelpCard help="119" /><HelpCard help="109" /></>;
  return (
    <section role="alert" className="flex flex-col gap-3 rounded-3xl bg-coral p-5 text-white">
      <h2>{HELP[help].title}</h2><p>{HELP[help].text}</p>
      <a className="btn bg-white text-coral" href={`tel:${help}`}>{HELP[help].call}</a>
    </section>
  );
}
