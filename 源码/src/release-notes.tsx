import { useMemo } from "react";
import { marked } from "marked";
import DOMPurify from "dompurify";

export function ReleaseNotes({source}:{source:string}) {
  const html = useMemo(() => {
    try {
      const raw = marked.parse(source, {async:false, gfm:true, breaks:true});
      // Release content is untrusted. Keep presentation only, with no URLs or scripts.
      return DOMPurify.sanitize(raw, {
        ALLOWED_TAGS: ["p","br","h1","h2","h3","h4","h5","h6","strong","em","b","i","del",
          "ul","ol","li","blockquote","pre","code","hr","table","thead","tbody","tr","th","td"],
        ALLOWED_ATTR: [], ALLOW_DATA_ATTR:false, ALLOW_ARIA_ATTR:false
      });
    } catch { return null; }
  },[source]);
  if (!html) return <p>{source}</p>;
  return <section className="releaseNotes" dangerouslySetInnerHTML={{__html:html}}/>;
}
