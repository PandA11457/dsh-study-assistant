window.__ModuleLoader__.load({
  id: 'dsh-study-assistant',
  factory: (require) => {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useMemo, useRef } = React
    const API = '/study-archive'
    let ACTIVE_JOB_ID = ''

    const CSS = `
.dsa-root{--dsa-ink:var(--dsw-alias-label-primary,#1d2a33);--dsa-muted:var(--dsw-alias-label-secondary,#68737a);--dsa-faint:var(--dsw-alias-label-tertiary,#8c9499);--dsa-bg:var(--dsw-alias-bg-layer-1,#ffffff);--dsa-bg2:var(--dsw-alias-bg-layer-2,#f7f8fa);--dsa-line:var(--dsw-alias-border-l2,#d7dce0);--dsa-line-soft:var(--dsw-alias-border-l3,#e8ebed);--dsa-accent:var(--dsw-alias-brand-primary,#1c4d6f);--dsa-accent-soft:color-mix(in srgb,var(--dsa-accent) 9%,transparent);--dsa-ok:var(--dsw-alias-state-success-primary,#237a57);--dsa-err:var(--dsw-alias-state-error-primary,#b43a32);--dsa-warn:#a56b20;color:var(--dsa-ink);font-family:inherit;font-size:13.5px;line-height:1.62;max-width:1160px;margin:0 auto;padding:6px 2px 44px}
.dsa-root *{box-sizing:border-box}
.dsa-root button{font:inherit}
.dsa-root button:focus-visible,.dsa-root input:focus-visible,.dsa-root textarea:focus-visible,.dsa-root select:focus-visible{outline:2px solid var(--dsa-accent);outline-offset:2px}
.dsa-hero{display:flex;justify-content:space-between;gap:22px;align-items:flex-end;padding:14px 2px 17px;border-bottom:2px solid var(--dsa-ink);margin-bottom:16px}
.dsa-eyebrow{font:600 10.5px/1.4 "Microsoft YaHei UI",sans-serif;letter-spacing:.2em;color:var(--dsa-accent);margin-bottom:6px}
.dsa-title{font-family:"Noto Serif SC","Songti SC",Georgia,"Times New Roman",serif;font-size:31px;font-weight:700;line-height:1.22;letter-spacing:.015em;margin:0 0 7px}
.dsa-subtitle{color:var(--dsa-muted);max-width:670px;margin:0;font-size:13px}
.dsa-hero-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end;flex:0 1 auto}
.dsa-model-pill{display:inline-flex;align-items:center;gap:7px;border:1px solid var(--dsa-line);background:var(--dsa-bg);border-radius:999px;padding:5px 11px;font-size:12px;color:var(--dsa-muted);max-width:320px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dsa-model-pill strong{color:var(--dsa-ink);font-weight:600}
.dsa-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--dsa-ok);flex:0 0 auto}
.dsa-dot.off{background:var(--dsa-warn)}
.dsa-button{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:1px solid var(--dsa-line);background:var(--dsa-bg);color:var(--dsa-ink);border-radius:6px;padding:6px 12px;font-size:12.5px;font-weight:600;cursor:pointer;line-height:1.5;transition:background .15s,border-color .15s,transform .1s;white-space:nowrap}
.dsa-button:hover{border-color:var(--dsa-accent);background:var(--dsa-accent-soft)}
.dsa-button:active{transform:translateY(1px)}
.dsa-button:disabled{opacity:.52;cursor:not-allowed;transform:none}
.dsa-button.primary{background:var(--dsw-alias-button-primary-fill,#1c4d6f);color:var(--dsw-alias-label-primary-foreground,#ffffff);border-color:transparent}
.dsa-button.primary:hover{background:var(--dsw-alias-button-primary-hover,#153c58)}
.dsa-button.quiet{border-color:transparent;background:transparent;color:var(--dsa-muted);padding:5px 8px}
.dsa-button.quiet:hover{color:var(--dsa-ink);background:var(--dsa-accent-soft)}
.dsa-button.danger{color:var(--dsa-err);border-color:color-mix(in srgb,var(--dsa-err) 42%,var(--dsa-line));background:transparent}
.dsa-button.danger:hover{background:color-mix(in srgb,var(--dsa-err) 8%,transparent);border-color:var(--dsa-err)}
.dsa-button.small{padding:4px 9px;font-size:12px}
.dsa-alert{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;border:1px solid var(--dsa-line);border-left:3px solid var(--dsa-accent);background:var(--dsa-bg);border-radius:5px;padding:9px 12px;margin:0 0 13px;font-size:13px;white-space:pre-wrap}
.dsa-alert.error{border-left-color:var(--dsa-err);color:var(--dsa-err)}
.dsa-alert.success{border-left-color:var(--dsa-ok);color:var(--dsa-ink)}
.dsa-alert.info{border-left-color:var(--dsa-accent)}
.dsa-alert-close{border:0;background:transparent;color:var(--dsa-muted);font-size:18px;line-height:1;cursor:pointer;padding:0 2px;flex:0 0 auto}
.dsa-tabs{display:flex;gap:2px;border-bottom:1px solid var(--dsa-line);margin-bottom:17px;overflow-x:auto}
.dsa-tab{appearance:none;border:0;border-bottom:2px solid transparent;margin-bottom:-1px;background:transparent;color:var(--dsa-muted);padding:9px 15px 10px;cursor:pointer;font-size:13.5px;font-weight:600;display:inline-flex;align-items:center;gap:7px;white-space:nowrap}
.dsa-tab:hover{color:var(--dsa-ink)}
.dsa-tab.active{color:var(--dsa-ink);border-bottom-color:var(--dsa-accent)}
.dsa-count{font-size:10.5px;font-weight:500;color:var(--dsa-faint);background:var(--dsa-bg2);border:1px solid var(--dsa-line-soft);padding:1px 6px;border-radius:999px;min-width:20px;text-align:center}
.dsa-card{background:var(--dsa-bg);border:1px solid var(--dsa-line);border-radius:8px}
.dsa-import-card{display:flex;justify-content:space-between;align-items:center;gap:18px;flex-wrap:wrap;padding:16px 18px;margin-bottom:16px;position:relative;overflow:hidden;border-top:2px solid var(--dsa-accent)}
.dsa-import-card.drag{background:var(--dsa-accent-soft);border-color:var(--dsa-accent)}
.dsa-import-copy{flex:1 1 280px;min-width:220px}
.dsa-import-copy h2{margin:0 0 2px;font-size:15.5px;font-family:"Noto Serif SC","Songti SC",Georgia,serif;letter-spacing:.02em}
.dsa-import-copy p{margin:0;color:var(--dsa-muted);font-size:12px}
.dsa-import-controls{display:flex;align-items:center;gap:9px;flex-wrap:wrap;justify-content:flex-end}
.dsa-select,.dsa-input,.dsa-textarea{width:100%;background:var(--dsa-bg);color:var(--dsa-ink);border:1px solid var(--dsa-line);border-radius:5px;padding:6px 9px;font:inherit;font-size:12.5px;line-height:1.55}
.dsa-select{width:auto;max-width:270px}
.dsa-input:hover,.dsa-select:hover,.dsa-textarea:hover{border-color:color-mix(in srgb,var(--dsa-accent) 45%,var(--dsa-line))}
.dsa-textarea{resize:vertical;min-height:74px}
.dsa-progress{height:2px;background:var(--dsa-line-soft);position:absolute;left:0;right:0;bottom:0;overflow:hidden}
.dsa-progress::after{content:"";position:absolute;inset:0;background:var(--dsa-accent);animation:dsa-slide 1.25s ease-in-out infinite;transform-origin:left}
@keyframes dsa-slide{0%{transform:translateX(-100%)}50%{transform:translateX(10%)}100%{transform:translateX(100%)}}
@keyframes dsa-spin{to{transform:rotate(360deg)}}
.dsa-spinner{display:inline-block;width:12px;height:12px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:dsa-spin .8s linear infinite;flex:0 0 auto}
.dsa-loading{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;color:var(--dsa-muted);padding:62px 20px;min-height:200px}
.dsa-loading .dsa-spinner{width:22px;height:22px;color:var(--dsa-accent)}
.dsa-library-grid{display:grid;grid-template-columns:minmax(210px,.7fr) minmax(0,2.2fr);gap:16px;align-items:start}
.dsa-index{padding:10px;position:sticky;top:10px}
.dsa-panel-head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:7px;padding:2px 3px}
.dsa-kicker{font:600 10px/1.4 "Microsoft YaHei UI",sans-serif;letter-spacing:.14em;color:var(--dsa-muted);text-transform:uppercase}
.dsa-doc-list{display:flex;flex-direction:column;gap:4px;max-height:600px;overflow:auto}
.dsa-doc-item{display:block;width:100%;text-align:left;background:transparent;border:1px solid transparent;border-left:2px solid transparent;border-radius:4px;padding:8px 9px;cursor:pointer;color:var(--dsa-ink)}
.dsa-doc-item:hover{background:var(--dsa-bg2)}
.dsa-doc-item.active{background:var(--dsa-accent-soft);border-left-color:var(--dsa-accent)}
.dsa-doc-title{font-weight:650;font-size:12.8px;line-height:1.4;overflow-wrap:anywhere}
.dsa-doc-meta{font-size:11px;color:var(--dsa-muted);margin-top:2px}
.dsa-doc-file{font-size:10.5px;color:var(--dsa-faint);margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsa-detail{padding:20px 23px 25px;min-width:0}
.dsa-detail-head{display:flex;justify-content:space-between;gap:14px;align-items:flex-start;border-bottom:1px solid var(--dsa-line);padding-bottom:14px;margin-bottom:15px}
.dsa-detail-title{font-family:"Noto Serif SC","Songti SC",Georgia,serif;font-size:25px;line-height:1.3;margin:0 0 7px;overflow-wrap:anywhere;font-weight:700}
.dsa-meta-line{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;color:var(--dsa-muted);font-size:11.5px}
.dsa-chip{display:inline-flex;align-items:center;border:1px solid var(--dsa-line);border-radius:999px;padding:1px 8px;font-size:10.5px;line-height:1.6;color:var(--dsa-muted);white-space:nowrap}
.dsa-chip.accent{color:var(--dsa-accent);border-color:color-mix(in srgb,var(--dsa-accent) 35%,var(--dsa-line));background:var(--dsa-accent-soft)}
.dsa-chip.ok{color:var(--dsa-ok);border-color:color-mix(in srgb,var(--dsa-ok) 35%,var(--dsa-line))}
.dsa-summary{background:var(--dsa-bg2);border-left:2px solid var(--dsa-accent);padding:11px 14px;border-radius:0 5px 5px 0;margin-bottom:19px}
.dsa-summary .dsa-kicker{margin-bottom:3px}
.dsa-summary .dsa-prose{font-size:13.2px}
.dsa-note{font-size:12px;color:var(--dsa-warn);background:color-mix(in srgb,var(--dsa-warn) 8%,transparent);border:1px solid color-mix(in srgb,var(--dsa-warn) 28%,var(--dsa-line));padding:7px 10px;border-radius:4px;margin:10px 0 0}
.dsa-section{margin-top:21px}
.dsa-section-title{display:flex;align-items:center;gap:9px;font-family:"Noto Serif SC","Songti SC",Georgia,serif;font-size:18px;font-weight:700;margin:0 0 10px}
.dsa-section-title::after{content:"";height:1px;flex:1;background:var(--dsa-line-soft)}
.dsa-section-title .dsa-count{font-family:"Microsoft YaHei UI",sans-serif;font-weight:500}
.dsa-chapter{margin:0 0 13px}
.dsa-chapter-title{font-size:11px;color:var(--dsa-muted);letter-spacing:.04em;padding:4px 0 5px;border-bottom:1px dashed var(--dsa-line-soft);margin-bottom:7px}
.dsa-kp{border-left:2px solid color-mix(in srgb,var(--dsa-accent) 55%,var(--dsa-line));padding:2px 0 3px 13px;margin-bottom:12px}
.dsa-kp:last-child{margin-bottom:0}
.dsa-kp-head{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}
.dsa-kp-name{font-weight:700;font-size:14px}
.dsa-kp-index{font-size:10.5px;color:var(--dsa-faint);font-variant-numeric:tabular-nums}
.dsa-why{font-size:12.5px;color:var(--dsa-muted);margin-top:5px;border-top:1px dotted var(--dsa-line-soft);padding-top:4px}
.dsa-why b{font-weight:600;color:var(--dsa-ink)}
.dsa-tags{display:flex;gap:5px;flex-wrap:wrap;margin-top:5px}
.dsa-tag{font-size:10.5px;color:var(--dsa-muted);background:var(--dsa-bg2);padding:0 6px;border-radius:3px;line-height:1.7}
.dsa-question{border:1px solid var(--dsa-line-soft);border-radius:5px;margin-bottom:7px;background:var(--dsa-bg)}
.dsa-question summary{cursor:pointer;padding:8px 11px;display:flex;align-items:baseline;gap:8px;list-style:none;font-size:12.7px}
.dsa-question summary::-webkit-details-marker{display:none}
.dsa-question summary::before{content:"＋";color:var(--dsa-accent);font-weight:700;font-size:12px;flex:0 0 auto}
.dsa-question[open] summary::before{content:"－"}
.dsa-question[open] summary{border-bottom:1px solid var(--dsa-line-soft);background:var(--dsa-bg2)}
.dsa-qtype{font-size:10.5px;border:1px solid var(--dsa-line);border-radius:3px;padding:0 5px;color:var(--dsa-muted);flex:0 0 auto;font-weight:500}
.dsa-answer{padding:9px 13px 11px 31px;font-size:12.7px}
.dsa-answer-label{font-size:10.5px;letter-spacing:.09em;color:var(--dsa-muted);margin:0 0 2px;font-weight:600}
.dsa-answer .dsa-why{padding-left:2px}
.dsa-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:58px 24px 64px;min-height:330px;color:var(--dsa-muted)}
.dsa-empty-mark{font-family:Georgia,"Times New Roman",serif;font-size:38px;line-height:1;color:var(--dsa-accent);opacity:.72;margin-bottom:12px}
.dsa-empty h3{font-family:"Noto Serif SC","Songti SC",Georgia,serif;font-size:21px;color:var(--dsa-ink);margin:0 0 5px}
.dsa-empty p{max-width:470px;margin:0;font-size:12.7px}
.dsa-steps{display:flex;gap:8px;margin-top:17px;flex-wrap:wrap;justify-content:center}
.dsa-step{border:1px solid var(--dsa-line);border-radius:4px;padding:4px 10px;font-size:11.5px;background:var(--dsa-bg)}
.dsa-step b{color:var(--dsa-accent);margin-right:5px;font-family:Georgia,serif}
.dsa-graph-toolbar{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:10px}
.dsa-legend{display:flex;gap:14px;flex-wrap:wrap;align-items:center;font-size:11.5px;color:var(--dsa-muted)}
.dsa-legend-item{display:inline-flex;align-items:center;gap:5px}
.dsa-legend-line{display:inline-block;width:20px;height:0;border-top:2px solid var(--dsa-line)}
.dsa-graph-grid{display:grid;grid-template-columns:minmax(0,1fr) 285px;gap:14px;align-items:start}
.dsa-graph-stage{overflow-x:auto;background:var(--dsa-bg);min-height:0}
.dsa-graph-stage svg{display:block;max-width:none;font-family:"Microsoft YaHei UI","Noto Sans SC",sans-serif}
.dsa-graph-viewport{position:relative;overflow:hidden}
.dsa-graph-viewport svg{touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab}
.dsa-graph-viewport.panning svg{cursor:grabbing}
.dsa-graph-zoom{position:absolute;right:10px;top:10px;z-index:2;display:flex;align-items:center;gap:4px;padding:4px;border:1px solid var(--dsa-line);border-radius:5px;background:rgba(251,248,241,.94);box-shadow:0 1px 4px rgba(30,45,55,.08)}
.dsa-graph-zoom button{min-width:27px;height:25px;padding:0 7px;border:1px solid transparent;border-radius:3px;background:transparent;color:var(--dsa-ink);font-size:12px;line-height:1;cursor:pointer}
.dsa-graph-zoom button:hover:not(:disabled){background:var(--dsa-soft);border-color:var(--dsa-line)}
.dsa-graph-zoom button:disabled{opacity:.38;cursor:default}
.dsa-graph-zoom span{min-width:42px;text-align:center;font-size:11px;color:var(--dsa-muted);font-variant-numeric:tabular-nums}
.dsa-graph-zoom-hint{position:absolute;left:10px;bottom:8px;z-index:2;padding:2px 7px;border-radius:3px;background:rgba(251,248,241,.88);font-size:10.5px;color:var(--dsa-muted);pointer-events:none}
.dsa-point-panel{padding:16px 17px;position:sticky;top:10px}
.dsa-point-panel h3{font-family:"Noto Serif SC","Songti SC",Georgia,serif;font-size:21px;margin:0 0 6px;line-height:1.35;overflow-wrap:anywhere}
.dsa-point-panel .dsa-kicker{margin-bottom:4px}
.dsa-point-section{margin-top:13px;border-top:1px solid var(--dsa-line-soft);padding-top:10px}
.dsa-point-section h4{font-size:11px;letter-spacing:.09em;color:var(--dsa-muted);margin:0 0 5px;font-weight:600}
.dsa-rel{font-size:12px;margin:0 0 7px}
.dsa-rel b{font-weight:650}
.dsa-rel small{display:block;color:var(--dsa-muted);font-size:11px;line-height:1.55;margin-top:1px;overflow-wrap:anywhere}
.dsa-ask-card{padding:15px 17px 17px;margin-bottom:14px}
.dsa-ask-controls{display:flex;gap:12px;flex-wrap:wrap;margin-bottom:9px}
.dsa-field{display:flex;flex-direction:column;gap:4px;flex:1 1 190px;min-width:0}
.dsa-field>span{font-size:11px;color:var(--dsa-muted);font-weight:600;letter-spacing:.03em}
.dsa-field .dsa-select{max-width:100%;width:100%}
.dsa-question-input{min-height:88px;font-size:13.4px;line-height:1.65}
.dsa-ask-actions{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:9px}
.dsa-ask-hint{font-size:11px;color:var(--dsa-muted)}
.dsa-ask-grid{display:grid;grid-template-columns:240px minmax(0,1fr);gap:14px;align-items:start}
.dsa-history{padding:11px;max-height:520px;overflow:auto}
.dsa-history-item{display:block;width:100%;border:1px solid transparent;border-left:2px solid transparent;background:transparent;color:var(--dsa-ink);text-align:left;border-radius:4px;padding:7px 8px;cursor:pointer;margin-bottom:3px}
.dsa-history-item:hover{background:var(--dsa-bg2)}
.dsa-history-item.active{background:var(--dsa-accent-soft);border-left-color:var(--dsa-accent)}
.dsa-history-q{font-size:12px;font-weight:600;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.dsa-history-meta{font-size:10.5px;color:var(--dsa-faint);margin-top:2px}
.dsa-answer-card{padding:17px 21px 21px;min-width:0}
.dsa-answer-title{font-family:"Noto Serif SC","Songti SC",Georgia,serif;font-size:20px;line-height:1.45;margin:0 0 8px;overflow-wrap:anywhere}
.dsa-answer-body{border-top:1px solid var(--dsa-line-soft);padding-top:12px}
.dsa-prose{font-size:13.3px;line-height:1.74;overflow-wrap:anywhere}
.dsa-prose>:first-child{margin-top:0}.dsa-prose>:last-child{margin-bottom:0}
.dsa-prose p{margin:.5em 0}
.dsa-prose h1,.dsa-prose h2,.dsa-prose h3,.dsa-prose h4{font-family:"Noto Serif SC","Songti SC",Georgia,serif;line-height:1.4;margin:.95em 0 .35em}
.dsa-prose h1{font-size:1.48em}.dsa-prose h2{font-size:1.3em}.dsa-prose h3{font-size:1.14em}.dsa-prose h4{font-size:1.02em}
.dsa-prose ul,.dsa-prose ol{margin:.4em 0;padding-left:1.55em}
.dsa-prose li{margin:.22em 0}
.dsa-prose code{font-family:"Cascadia Mono",Consolas,"Microsoft YaHei UI",monospace;font-size:.9em;background:var(--dsa-bg2);border:1px solid var(--dsa-line-soft);border-radius:3px;padding:.08em .32em}
.dsa-prose pre{margin:.7em 0;padding:10px 12px;background:var(--dsa-bg2);border:1px solid var(--dsa-line-soft);border-radius:5px;overflow:auto;line-height:1.55}
.dsa-prose pre code{padding:0;border:0;background:transparent}
.dsa-prose blockquote{margin:.6em 0;padding:2px 0 2px 12px;border-left:2px solid var(--dsa-line);color:var(--dsa-muted)}
.dsa-prose strong{font-weight:700}
.dsa-prose hr{border:0;border-top:1px solid var(--dsa-line);margin:1em 0}
.dsa-cmd-section{margin-bottom:19px}
.dsa-cmd-section-head{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px}
.dsa-cmd-section-head h3{font-family:"Noto Serif SC","Songti SC",Georgia,serif;font-size:19px;margin:0}
.dsa-cmd-section-note{font-size:12px;color:var(--dsa-muted);margin:-3px 0 10px}
.dsa-command{padding:13px 15px 12px;margin-bottom:9px}
.dsa-command-top{display:flex;gap:9px;align-items:center;margin-bottom:8px}
.dsa-command-title{flex:1 1 auto;font-weight:650;font-size:13px}
.dsa-command-scope{font-size:10.5px;border-radius:999px;border:1px solid var(--dsa-line);padding:1px 7px;color:var(--dsa-muted);white-space:nowrap}
.dsa-command-fields{display:grid;grid-template-columns:minmax(150px,.55fr) minmax(0,1.45fr);gap:10px}
.dsa-command .dsa-textarea{min-height:135px;font-size:12px;line-height:1.65}
.dsa-actions-bar{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:4px}
.dsa-dirty{font-size:11.5px;color:var(--dsa-warn);display:flex;align-items:center;gap:5px}
.dsa-clean{font-size:11.5px;color:var(--dsa-faint)}
.dsa-footer-note{margin-top:17px;padding-top:9px;border-top:1px solid var(--dsa-line-soft);font-size:11px;color:var(--dsa-faint);display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}
@media(max-width:850px){.dsa-hero{align-items:flex-start;flex-direction:column}.dsa-hero-tools{justify-content:flex-start}.dsa-library-grid{grid-template-columns:1fr}.dsa-index{position:static}.dsa-doc-list{max-height:230px}.dsa-graph-grid{grid-template-columns:1fr}.dsa-point-panel{position:static}.dsa-ask-grid{grid-template-columns:1fr}.dsa-history{max-height:190px}.dsa-command-fields{grid-template-columns:1fr}.dsa-title{font-size:27px}.dsa-detail{padding:16px 16px 20px}}
@media(prefers-reduced-motion:reduce){.dsa-progress::after,.dsa-spinner{animation:none}}
/* The archive keeps its own opaque paper surface under any DSH theme or backdrop. */
.dsa-root{--dsa-ink:#1d2a33;--dsa-muted:#5f6b73;--dsa-faint:#818a90;--dsa-bg:#fbf8f1;--dsa-bg2:#f1ecdf;--dsa-line:#cfc6b5;--dsa-line-soft:#e2dacb;--dsa-accent:#1c4d6f;--dsa-accent-soft:#e8eef2;--dsa-ok:#237a57;--dsa-err:#a33a32;--dsa-warn:#95601a;box-sizing:border-box;width:100%;min-height:100%;background:#f6f1e6 !important;border:1px solid #d7cebd;border-radius:10px;padding:20px 26px 36px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.45);color:#1d2a33}
.dsa-root .dsa-card,.dsa-root .dsa-question,.dsa-root .dsa-alert{background:#fbf8f1}
.dsa-root .dsa-import-card{border-top:2px solid #1c4d6f;background:#fbf8f1}
.dsa-root .dsa-button.primary{background:#1c4d6f;color:#fff;border-color:#1c4d6f}
.dsa-root .dsa-button.primary:hover{background:#153c58}
.dsa-root .dsa-button.danger{background:#fbf8f1;color:#a33a32}
.dsa-root .dsa-button.danger:hover{background:#f6e8e4}
.dsa-root button.dsa-tab{color:#5f6b73 !important}
.dsa-root button.dsa-tab:hover{color:#1d2a33 !important}
.dsa-root button.dsa-tab.active{color:#1d2a33 !important;border-bottom-color:#1c4d6f !important}
.dsa-root .dsa-button{color:#1d2a33 !important}
.dsa-root .dsa-button.primary,.dsa-root .dsa-button.primary:hover{color:#ffffff !important}
.dsa-root .dsa-button.quiet{color:#5f6b73 !important}
.dsa-root .dsa-button.danger{color:#a33a32 !important}
.dsa-root .dsa-graph-stage{background:#fbf8f1}
.dsa-root .dsa-graph-grid{grid-template-columns:minmax(0,1fr)}
.dsa-root .dsa-point-panel{position:static}
.dsa-root .dsa-graph-stage{overflow-x:auto}
.dsa-root .dsa-graph-stage svg{max-width:100%;height:auto}
.dsa-root .dsa-doc-item.active,.dsa-root .dsa-history-item.active{background:#e8eef2;border-left-color:#1c4d6f}
.dsa-root .dsa-select,.dsa-root .dsa-input,.dsa-root .dsa-textarea{background:#fbf8f1;color:#1d2a33}
.dsa-root .dsa-select option{background:#fbf8f1;color:#1d2a33}
.dsa-root ::placeholder{color:#889097}
.dsa-root ::selection{background:#d7e3eb;color:#132d3d}
.dsa-root .dsa-extract-warn{font-size:11.5px;color:var(--dsa-warn);background:#fbf4e7;border:1px solid #e7d2ac;border-radius:4px;padding:7px 10px;margin:0 0 10px}
.dsa-root .dsa-import-meta{font-size:11.5px;color:var(--dsa-muted);margin:7px 0 0}
.dsa-root .dsa-workflow-strip{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;font-size:11.5px;color:var(--dsa-muted);padding:9px 13px;margin-bottom:12px;border:1px dashed var(--dsa-line);border-radius:6px;background:#fbf8f1}
.dsa-root .dsa-workflow-strip b{color:#1c4d6f}
.dsa-root .dsa-folder-card{transition:box-shadow .15s ease,border-color .15s ease}
.dsa-root .dsa-folder-card:hover{box-shadow:0 5px 18px rgba(28,77,111,.10);border-color:#9eb4c4}
.dsa-root .dsa-doc-file{font-size:11px;color:var(--dsa-muted);overflow-wrap:anywhere}
.dsa-root .dsa-graph-stage .dsa-graph-viewport{min-height:560px;background:#fbf8f1}
.dsa-root .dsa-graph-stage .dsa-graph-viewport svg{width:100%;height:620px;max-width:100%}
.dsa-main-shell{box-sizing:border-box;height:100%;width:100%;overflow-y:auto;overflow-x:hidden;padding:24px clamp(16px,3vw,40px) 46px;background:radial-gradient(ellipse at 50% -10%,#26363f 0%,#12181d 52%,#0b0f12 100%)}
.dsa-main-shell>.dsa-root{max-width:1120px;margin:0 auto;box-shadow:0 18px 45px rgba(0,0,0,.28),inset 0 0 0 1px rgba(255,255,255,.45)}
@media(max-width:850px){.dsa-main-shell{padding:14px 10px 34px}.dsa-main-shell>.dsa-root{border-radius:7px;padding:16px 15px 28px}}
/* Ability atlas: one shared visual identity across the graph and the assessment sheet. */
.dsa-subject-filter{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:0 0 10px}
.dsa-subject-chip{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--dsa-line);background:#fbf8f1;color:var(--dsa-muted);border-radius:999px;padding:4px 10px;font:inherit;font-size:11.5px;line-height:1.4;cursor:pointer}
.dsa-subject-chip:hover{border-color:var(--chip,#1c4d6f);color:var(--dsa-ink)}
.dsa-subject-chip.active{background:var(--chip,#1c4d6f);border-color:var(--chip,#1c4d6f);color:#fff}
.dsa-root .dsa-subject-chip.active{color:#fff !important}
.dsa-subject-key{display:inline-flex;align-items:center;gap:6px}
.dsa-ability-banner{display:flex;justify-content:space-between;align-items:center;gap:22px;padding:20px 22px;margin-bottom:13px;border-top:2px solid #1c4d6f}
.dsa-ability-banner h2{font-family:"Noto Serif SC","Songti SC",Georgia,serif;font-size:24px;line-height:1.3;margin:3px 0 7px}
.dsa-ability-banner p{font-size:12px;line-height:1.7;color:var(--dsa-muted);margin:0;max-width:660px}
.dsa-ability-total{flex:0 0 auto;text-align:right;border-left:1px solid var(--dsa-line-soft);padding-left:22px}
.dsa-ability-total strong{display:block;font:700 46px/1 Georgia,"Times New Roman",serif;color:#1c4d6f;letter-spacing:-.03em}
.dsa-ability-total span{display:block;font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--dsa-muted);margin-top:3px}
.dsa-ability-total small{display:block;font-size:11px;color:var(--dsa-muted);margin-top:7px}
.dsa-ability-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:14px}
.dsa-root .dsa-ability-subject{position:relative;display:flex;flex-direction:column;align-items:stretch;text-align:left;background:#fffdf8;border:1px solid var(--dsa-line);border-top:3px solid var(--subject,#1c4d6f);border-radius:5px;padding:12px 13px 11px;cursor:pointer;color:var(--dsa-ink);font:inherit;transition:box-shadow .15s ease,transform .15s ease}
.dsa-ability-subject:hover{transform:translateY(-1px);box-shadow:0 3px 10px rgba(30,45,55,.1)}
.dsa-ability-subject.active{box-shadow:0 0 0 2px var(--subject,#1c4d6f);background:#fffefa}
.dsa-subject-head{display:flex;align-items:center;gap:8px}
.dsa-subject-glyph{display:inline-grid;place-items:center;width:29px;height:29px;border-radius:4px;background:var(--soft,#e8eef2);color:var(--subject,#1c4d6f);font:700 15px/1 Georgia,"Times New Roman",serif;flex:0 0 auto;border:1px solid color-mix(in srgb,var(--subject,#1c4d6f) 28%,transparent)}
.dsa-subject-label{font-family:"Noto Serif SC","Songti SC",Georgia,serif;font-size:16px;font-weight:700;line-height:1.25}
.dsa-subject-latin{font-size:9px;letter-spacing:.09em;color:var(--dsa-faint);text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block;margin-top:2px}
.dsa-subject-scoreline{display:flex;align-items:baseline;justify-content:space-between;gap:6px;margin-top:11px}
.dsa-subject-scoreline strong{font:700 30px/1 Georgia,"Times New Roman",serif;color:var(--subject,#1c4d6f)}
.dsa-subject-scoreline strong small{font:500 11px/1 "Microsoft YaHei UI",sans-serif;color:var(--dsa-faint);margin-left:2px}
.dsa-grade{display:inline-block;border-radius:999px;padding:2px 7px;font-size:10px;font-weight:650;white-space:nowrap;border:1px solid var(--dsa-line)}
.dsa-grade.achieved{color:#146447;background:#e1f2ea;border-color:#9bcdb8}
.dsa-grade.near{color:#855a12;background:#fbf1dc;border-color:#d9bb82}
.dsa-grade.building{color:#235579;background:#e8f0f6;border-color:#abc4d6}
.dsa-grade.limited{color:#7b4b19;background:#f7eadb;border-color:#d6b18a}
.dsa-grade.empty{color:#66727a;background:#f1eee6;border-color:#d6cfc1}
.dsa-subject-target{font-size:11px;color:var(--dsa-muted);line-height:1.5;margin-top:7px;min-height:33px}
.dsa-score-track{height:5px;border-radius:4px;background:#ece6d9;position:relative;margin-top:8px;overflow:visible}
.dsa-score-fill{height:100%;border-radius:4px;background:var(--subject,#1c4d6f);transition:width .25s ease}
.dsa-score-pass{position:absolute;top:-3px;width:1px;height:11px;background:#1d2a33;opacity:.55}
.dsa-subject-foot{display:flex;justify-content:space-between;gap:6px;font-size:10px;color:var(--dsa-faint);margin-top:5px}
.dsa-subject-foot b{font-weight:600;color:var(--dsa-muted)}
.dsa-root .dsa-section-heading{display:flex;justify-content:space-between;align-items:flex-end;gap:10px;margin:15px 2px 8px}
.dsa-section-heading h3{font-family:"Noto Serif SC","Songti SC",Georgia,serif;font-size:19px;margin:0;line-height:1.35}
.dsa-section-heading p{font-size:11px;color:var(--dsa-muted);margin:2px 0 0;line-height:1.6}
.dsa-level-card{padding:15px 17px;margin-bottom:12px;border-top:2px solid var(--subject,#1c4d6f)}
.dsa-level-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.dsa-root .dsa-level-option{display:flex;flex-direction:column;align-items:stretch;text-align:left;border:1px solid var(--dsa-line);border-radius:5px;padding:10px 11px;background:#fffdf8;color:var(--dsa-ink);cursor:pointer;font:inherit;min-width:0}
.dsa-level-option:hover{border-color:var(--level,#1c4d6f)}
.dsa-level-option.active{border-color:var(--level,#1c4d6f);box-shadow:inset 0 0 0 1px var(--level,#1c4d6f);background:var(--soft,#eef3f6)}
.dsa-level-option:disabled{opacity:.62;cursor:wait}
.dsa-level-top{display:flex;align-items:center;justify-content:space-between;gap:5px}
.dsa-level-tag{font-size:9.5px;color:var(--level,#1c4d6f);letter-spacing:.08em;font-weight:700}
.dsa-level-current{font-size:9.5px;color:var(--level,#1c4d6f);font-weight:700}
.dsa-level-name{font-size:13px;font-weight:700;line-height:1.4;margin-top:5px}
.dsa-level-desc{font-size:11px;line-height:1.6;color:var(--dsa-muted);margin-top:5px;flex:1}
.dsa-level-pass{font-size:10.5px;color:var(--level,#1c4d6f);font-weight:650;margin-top:8px}
.dsa-ability-subhead{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:15px 18px;margin-bottom:12px;background:#fbf8f1;border-left:4px solid var(--subject,#1c4d6f)}
.dsa-ability-subhead h3{font-family:"Noto Serif SC","Songti SC",Georgia,serif;font-size:22px;margin:2px 0 4px;line-height:1.3}
.dsa-ability-subhead p{font-size:12px;line-height:1.65;color:var(--dsa-muted);margin:0;max-width:650px}
.dsa-ability-stat{font-size:11px;color:var(--dsa-muted);text-align:right;line-height:1.75;flex:0 0 auto}
.dsa-ability-stat b{font:700 17px/1 Georgia,serif;color:var(--subject,#1c4d6f)}
.dsa-dim-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin-bottom:13px}
.dsa-dim-card{padding:13px 14px;min-width:0}
.dsa-dim-head{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.dsa-dim-head strong{font-family:"Noto Serif SC","Songti SC",Georgia,serif;font-size:15px}
.dsa-dim-score{font:700 22px/1 Georgia,serif;color:var(--subject,#1c4d6f)}
.dsa-dim-score small{font:500 10px/1 "Microsoft YaHei UI",sans-serif;color:var(--dsa-faint);margin-left:1px}
.dsa-dim-meta{font-size:10.5px;color:var(--dsa-muted);margin-top:5px;line-height:1.6}
.dsa-cluster-list{display:flex;flex-wrap:wrap;gap:4px;margin-top:8px}
.dsa-cluster{font-size:10px;border:1px solid var(--dsa-line-soft);border-radius:3px;padding:1px 5px;color:var(--dsa-faint);line-height:1.55}
.dsa-cluster.hit{color:var(--dsa-ink);border-color:color-mix(in srgb,var(--subject,#1c4d6f) 38%,#d6cfc1);background:var(--soft,#eef3f6)}
.dsa-cluster.hit::before{content:"✓ ";color:var(--subject,#1c4d6f);font-weight:700}
.dsa-rating-card{padding:15px 17px;border-top:2px solid var(--subject,#1c4d6f)}
.dsa-rating-card .dsa-prose{font-size:12px}
.dsa-rate-row{display:flex;align-items:center;gap:12px;padding:9px 0;border-top:1px solid var(--dsa-line-soft);flex-wrap:wrap}
.dsa-rate-row:first-of-type{border-top:1px solid var(--dsa-line-soft)}
.dsa-rate-name{flex:1 1 130px;min-width:110px}
.dsa-rate-name b{display:block;font-size:12.5px}
.dsa-rate-name small{display:block;font-size:10.5px;color:var(--dsa-faint);margin-top:2px}
.dsa-rate-scale{display:flex;gap:4px;flex-wrap:wrap}
.dsa-root .dsa-rate-btn{appearance:none;border:1px solid var(--dsa-line);border-radius:4px;background:#fffdf8;color:var(--dsa-muted);font:inherit;font-size:11px;line-height:1.4;padding:4px 8px;cursor:pointer;min-width:50px;text-align:center}
.dsa-rate-btn span{display:inline-block;margin-right:3px;font:700 11px/1 Georgia,serif}
.dsa-rate-btn:hover{border-color:var(--subject,#1c4d6f);color:var(--dsa-ink)}
.dsa-root .dsa-rate-btn.active{background:var(--subject,#1c4d6f);border-color:var(--subject,#1c4d6f);color:#fff !important}
.dsa-rate-actions{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:11px;padding-top:10px;border-top:1px solid var(--dsa-line-soft)}
.dsa-rate-hint{font-size:10.5px;line-height:1.6;color:var(--dsa-muted);max-width:540px}
.dsa-ability-footnote{font-size:10.5px;line-height:1.65;color:var(--dsa-faint);padding:2px 2px 0}
.dsa-math{display:inline-block;max-width:100%;vertical-align:middle}
.dsa-math .katex{font-size:1.06em}
.dsa-math-display{display:block;margin:10px 0;padding:10px 13px;background:#fbf8f1;border-top:1px solid var(--dsa-line-soft);border-bottom:1px solid var(--dsa-line-soft);overflow-x:auto;overflow-y:hidden;text-align:center}
.dsa-math-display .katex-display{margin:0}
.dsa-prose .katex-display{margin:.35em 0;overflow-x:auto;overflow-y:hidden}
.dsa-math-fallback{display:inline-block;font-family:"Cascadia Mono",Consolas,monospace;font-size:12px;line-height:1.65;color:#74502f;background:#fbf8f1;border:1px dashed #d8c7a7;border-radius:3px;padding:0 4px;white-space:pre-wrap}
.dsa-math-fallback.dsa-math-display{margin:9px 0;padding:9px 11px;width:100%}
.dsa-formula-block{margin:13px 0 8px;padding:12px 15px 8px;background:#fbf8f1;border:1px solid #ddd0b8;border-left:3px solid var(--dsa-accent);border-radius:2px}
.dsa-formula-block .dsa-kicker{margin-bottom:3px;color:var(--dsa-accent)}
.dsa-formula-body .dsa-math-display{margin:0;padding:4px 0 6px;background:transparent;border:0;text-align:left}
.dsa-formula-body .katex-display{margin:0;text-align:left;font-size:1.13em}
.dsa-derivation-block{margin:13px 0 5px;padding:11px 15px 11px;border-top:1px solid var(--dsa-line);border-bottom:1px solid var(--dsa-line-soft);background:#fffdf8}
.dsa-derivation-list{list-style:none;margin:8px 0 0;padding:0;counter-reset:dsa-step;display:flex;flex-direction:column;gap:8px}
.dsa-derivation-list>li{counter-increment:dsa-step;position:relative;padding-left:31px;min-width:0}
.dsa-derivation-list>li::before{content:counter(dsa-step);position:absolute;left:0;top:1px;display:inline-flex;align-items:center;justify-content:center;width:21px;height:21px;border:1px solid color-mix(in srgb,var(--dsa-accent) 45%,#cbbfae);border-radius:50%;color:var(--dsa-accent);font:700 11px/1 Georgia,"Times New Roman",serif;background:#f8f3e8}
.dsa-derivation-list .dsa-prose{font-size:12.9px;line-height:1.7;color:var(--dsa-ink)}
.dsa-derivation-list .dsa-prose p{margin:.12em 0}
.dsa-derivation-list .dsa-math-display{margin:6px 0;padding:7px 10px}
.dsa-subpoints-block{margin:12px 0 8px;padding:12px 15px;background:#fcfaf4;border:1px solid var(--dsa-line-soft);border-left:3px solid #9c7a4b;border-radius:2px}
.dsa-subpoints-block .dsa-kicker{color:#7d6038}
.dsa-subpoints-list{list-style:none;margin:8px 0 0;padding:0;counter-reset:dsa-subpoint;display:flex;flex-direction:column;gap:9px}
.dsa-subpoints-list>li{counter-increment:dsa-subpoint;position:relative;padding-left:34px;min-width:0}
.dsa-subpoints-list>li::before{content:counter(dsa-subpoint,decimal-leading-zero);position:absolute;left:0;top:1px;display:inline-flex;align-items:center;justify-content:center;width:25px;height:21px;border:1px solid #d2bfa2;border-radius:3px;color:#7d6038;font:700 10px/1 Georgia,"Times New Roman",serif;background:#f8f1e3}
.dsa-subpoints-list .dsa-prose{font-size:12.9px;line-height:1.78;color:var(--dsa-ink)}
.dsa-subpoints-list .dsa-prose p{margin:.12em 0}
.dsa-subpoints-list .dsa-math-display{margin:6px 0;padding:7px 10px}
.dsa-kp .dsa-why .dsa-prose{display:inline;font-size:12.3px}
.dsa-kp .dsa-why .dsa-prose p{display:inline;margin:0}
.dsa-answer .dsa-why .dsa-prose{display:inline;font-size:12.3px}
.dsa-answer .dsa-why .dsa-prose p{display:inline;margin:0}
@media(max-width:980px){.dsa-ability-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.dsa-level-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:680px){.dsa-ability-banner{align-items:flex-start;flex-direction:column}.dsa-ability-total{text-align:left;border-left:0;border-top:1px solid var(--dsa-line-soft);padding:10px 0 0;width:100%}.dsa-ability-grid,.dsa-level-grid,.dsa-dim-grid{grid-template-columns:1fr}.dsa-ability-subhead{align-items:flex-start;flex-direction:column}.dsa-ability-stat{text-align:left}}
/* Source atlas, dedicated practice, and quick locator palette. */
.dsa-root .dsa-question summary .dsa-prose{display:inline}
.dsa-root .dsa-question summary .dsa-prose p{display:inline;margin:0}
.dsa-practice-grid{display:grid;grid-template-columns:260px minmax(0,1fr);gap:12px;align-items:start}
.dsa-point-list{display:flex;flex-direction:column;gap:5px;max-height:580px;overflow:auto}
.dsa-point-item{display:block;width:100%;text-align:left;border:1px solid var(--dsa-line-soft);border-radius:4px;background:#fbf8f1;padding:8px 9px;font:inherit;color:var(--dsa-ink);cursor:pointer}
.dsa-point-item:hover{border-color:var(--dsa-accent)}
.dsa-point-item.active{background:#e8eef2;border-color:var(--dsa-accent);border-left:3px solid var(--dsa-accent);padding-left:7px}
.dsa-point-item b{display:block;font-size:12.4px;line-height:1.45}
.dsa-point-item small{display:block;color:var(--dsa-muted);font-size:10.7px;margin-top:3px;line-height:1.4}
.dsa-point-detail{padding:18px 20px}
.dsa-point-detail h2{font-family:"Noto Serif SC","Songti SC",Georgia,serif;font-size:23px;margin:3px 0 8px}
.dsa-practice-actions{display:flex;gap:7px;flex-wrap:wrap;margin:10px 0}
.dsa-practice-problem{border:1px solid var(--dsa-line-soft);border-radius:5px;background:#fcfaf5;padding:13px 15px;margin:10px 0}
.dsa-practice-problem h4{margin:0 0 8px;font-size:12px;letter-spacing:.06em;color:var(--dsa-accent);font-family:Georgia,"Noto Serif SC",serif;text-transform:uppercase}
.dsa-practice-question{font-size:14px;line-height:1.85;color:var(--dsa-ink)}
.dsa-options{display:grid;gap:6px;margin:11px 0}
.dsa-option{display:flex;gap:8px;align-items:flex-start;border:1px solid var(--dsa-line-soft);border-radius:4px;padding:8px 10px;font-size:13px;line-height:1.65;cursor:pointer;background:#fbf8f1}
.dsa-option:hover{border-color:var(--dsa-accent)}
.dsa-option.selected{border-color:var(--dsa-accent);background:#edf2f4}
.dsa-option input{margin-top:4px;accent-color:#1c4d6f}
.dsa-option .dsa-prose p{margin:0}
.dsa-answer-reveal{border-top:1px dashed var(--dsa-line);margin-top:12px;padding-top:11px}
.dsa-feedback{display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin-top:10px}
.dsa-feedback small{color:var(--dsa-muted);font-size:11.5px}
.dsa-source-box{margin-top:11px;border-left:3px solid #7c8a94;padding:9px 12px;background:#f8f5ef;border-radius:0 4px 4px 0}
.dsa-source-box blockquote{margin:5px 0 0;font-size:12.5px;line-height:1.8;color:#414b52}
.dsa-source-page{font:700 10.5px/1.4 Georgia,serif;letter-spacing:.09em;color:#1c4d6f;text-transform:uppercase}
.dsa-locator-backdrop{position:fixed;inset:0;z-index:1000;display:flex;align-items:flex-start;justify-content:center;padding:78px 16px 30px;background:rgba(12,19,25,.58);backdrop-filter:blur(3px)}
.dsa-locator{width:min(760px,100%);max-height:calc(100vh - 120px);display:flex;flex-direction:column;background:#f5f1e8;color:#1d2a33;border:1px solid #c8bcae;border-radius:8px;box-shadow:0 24px 70px rgba(0,0,0,.4);overflow:hidden;font-family:"Microsoft YaHei UI","Noto Sans SC",sans-serif}
.dsa-locator-head{padding:17px 20px 13px;border-bottom:1px solid #d8cdbf;display:flex;align-items:center;justify-content:space-between;gap:12px}
.dsa-locator-head h3{margin:2px 0 0;font-family:"Noto Serif SC","Songti SC",Georgia,serif;font-size:22px;color:#162b38}
.dsa-locator-search{padding:12px 20px;border-bottom:1px solid #ded4c7;display:flex;gap:8px;align-items:center}
.dsa-locator-search input{flex:1;min-width:0;border:1px solid #ab9e91;border-radius:4px;background:#fffdf8;padding:10px 12px;font:inherit;font-size:14px;color:#162b38;outline:none}
.dsa-locator-search input:focus{border-color:#1c4d6f;box-shadow:0 0 0 2px rgba(28,77,111,.15)}
.dsa-locator-results{display:grid;grid-template-columns:260px minmax(0,1fr);min-height:260px;overflow:hidden;flex:1}
.dsa-locator-list{overflow:auto;max-height:480px;border-right:1px solid #ded4c7;padding:10px}
.dsa-locator-item{display:block;width:100%;text-align:left;border:1px solid transparent;border-radius:4px;background:transparent;padding:8px 9px;font:inherit;color:#1d2a33;cursor:pointer}
.dsa-locator-item:hover,.dsa-locator-item.active{background:#e7edf1;border-color:#c8d5de}
.dsa-locator-item b{display:block;font-size:12.5px}
.dsa-locator-item small{display:block;color:#69747b;font-size:10.7px;margin-top:3px}
.dsa-locator-preview{overflow:auto;max-height:480px;padding:15px 18px}
.dsa-locator-preview h4{margin:0 0 3px;font-family:"Noto Serif SC",Georgia,serif;font-size:19px;color:#162b38}
.dsa-locator-preview blockquote{margin:8px 0;padding:9px 11px;background:#fbf8f1;border-left:3px solid #1c4d6f;font-size:12.7px;line-height:1.8;white-space:pre-wrap}
@media(max-width:760px){.dsa-practice-grid,.dsa-locator-results{grid-template-columns:1fr}.dsa-locator-list{border-right:0;border-bottom:1px solid #ded4c7;max-height:170px}}
/* Subject gates, English wordbooks, question banks and daily recitation. */
.dsa-subject-home{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:4px 0 12px}
.dsa-subject-card{display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:12px;align-items:center;text-align:left;width:100%;background:var(--dsa-bg);border:1px solid var(--dsa-line);border-top:3px solid var(--subject);border-radius:8px;padding:17px 18px;cursor:pointer;color:var(--dsa-ink);font:inherit;transition:transform .12s,box-shadow .12s,border-color .12s}
.dsa-subject-card:hover{border-color:var(--subject);box-shadow:0 5px 18px rgba(30,48,60,.08);transform:translateY(-1px)}
.dsa-subject-mark{width:42px;height:42px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--soft);color:var(--subject);font:700 19px/1 Georgia,"Noto Serif SC",serif}
.dsa-subject-card h3{margin:0;font:700 19px/1.35 "Noto Serif SC","Songti SC",Georgia,serif}
.dsa-subject-card .dsa-kicker{margin:1px 0 3px;color:var(--subject)}
.dsa-subject-card p{margin:0;color:var(--dsa-muted);font-size:12px;line-height:1.65}
.dsa-subject-card-count{text-align:right;white-space:nowrap;color:var(--subject)}
.dsa-subject-card-count b{display:block;font:700 25px/1.1 Georgia,serif}
.dsa-subject-card-count small{font-size:11px;color:var(--dsa-muted)}
.dsa-subject-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:2px 0 12px}
.dsa-english-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:12px 14px;margin-bottom:12px}
.dsa-english-toolbar label{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:12px;color:var(--dsa-muted)}
.dsa-english-toolbar .dsa-input{width:88px}
.dsa-english-section{padding:17px 19px;margin-bottom:13px}
.dsa-english-section h2,.dsa-english-section h3{font-family:"Noto Serif SC","Songti SC",Georgia,serif;margin:1px 0 5px}
.dsa-english-section h2{font-size:24px}
.dsa-english-section p{margin:4px 0;color:var(--dsa-muted);font-size:12.5px}
.dsa-word-tools{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin:14px 0 10px}
.dsa-word-scroll{max-height:68vh;overflow:auto;padding:2px 5px 8px 2px}
.dsa-letter-head{display:flex;align-items:center;gap:9px;margin:13px 0 8px;color:var(--dsa-accent);font:700 17px/1 Georgia,"Times New Roman",serif;letter-spacing:.04em}
.dsa-letter-head::after{content:"";height:1px;flex:1;background:var(--dsa-line)}
.dsa-word-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(224px,1fr));gap:9px}
.dsa-word-card{background:#fcfaf4;border:1px solid var(--dsa-line-soft);border-radius:7px;padding:11px 13px;break-inside:avoid;position:relative;overflow:hidden}
.dsa-word-card::before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:#775392;opacity:.55}
.dsa-word-card h4{margin:0;font:700 20px/1.3 Georgia,"Times New Roman",serif;letter-spacing:.012em;color:#342742;overflow-wrap:anywhere}
.dsa-word-phonetic{display:block;color:#775392;font:13px/1.55 "Times New Roman",Georgia,serif;margin:1px 0 5px}
.dsa-word-meaning{font-size:13px;line-height:1.72;white-space:pre-wrap;color:var(--dsa-ink)}
.dsa-word-meaning b{color:var(--dsa-accent);font-family:Georgia,serif;font-weight:600;margin-right:4px}
.dsa-word-example{margin-top:6px;padding-top:6px;border-top:1px dashed var(--dsa-line-soft);font:12px/1.65 "Times New Roman",Georgia,serif;color:var(--dsa-muted);white-space:pre-wrap}
.dsa-daily-window{border:1px solid #cfc2dc;border-left:4px solid #775392;border-radius:7px;background:#fbf8fd;padding:14px 16px;margin:5px 0 15px}
.dsa-daily-window h3{margin:1px 0 4px;color:#3f2d55}
.dsa-daily-words{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:9px;margin-top:11px}
.dsa-daily-word{background:#fff;border:1px solid #d9cee3;border-radius:6px;padding:11px 12px}
.dsa-daily-word h4{font:700 20px/1.35 Georgia,"Times New Roman",serif;margin:0 0 2px;color:#38264c}
.dsa-daily-word .dsa-word-answer{margin:7px 0;padding:8px 10px;background:#f6f0fa;border-radius:4px;font-size:12.6px;line-height:1.7;white-space:pre-wrap}
.dsa-daily-meta{display:flex;gap:7px;align-items:center;flex-wrap:wrap;color:var(--dsa-muted);font-size:11.6px;margin:6px 0}
.dsa-english-bank-card{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:13px 15px;margin-bottom:9px;background:#fcfaf5}
.dsa-english-bank-card h4{margin:0 0 2px;font:600 14px/1.5 "Noto Serif SC",Georgia,serif}
.dsa-english-bank-card small{color:var(--dsa-muted)}
.dsa-practice-toolbar{display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin-bottom:10px}
.dsa-exam-toolbar{display:flex;align-items:flex-end;gap:10px 16px;flex-wrap:wrap;padding:11px 14px;margin:11px 0;border:1px solid #d8cdbf;border-radius:7px;background:#faf7f0}
.dsa-exam-toolbar label{display:flex;flex-direction:column;gap:4px;font-size:11px;letter-spacing:.06em;color:var(--dsa-muted);text-transform:uppercase}
.dsa-exam-toolbar .dsa-select{max-width:min(420px,72vw);min-width:240px}
.dsa-exam-toolbar-note{margin-left:auto;text-align:right;font-size:11.5px;color:var(--dsa-muted);line-height:1.65}
.dsa-exam-group{margin:13px 0 17px}
.dsa-exam-source{border:1px solid #d8cdbf;border-left:4px solid #775392;border-radius:7px;background:#fdfbf6;padding:14px 17px;margin:8px 0 10px}
.dsa-exam-source-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px;padding-bottom:7px;border-bottom:1px solid #e5dccf}
.dsa-exam-source-head b{font:600 12px/1.5 Georgia,"Noto Serif SC",serif;letter-spacing:.09em;color:#5d3b79;text-transform:uppercase}
.dsa-exam-source-head small{color:var(--dsa-muted);font-size:11.5px}
.dsa-exam-passage{font:14.5px/2 "Georgia","Times New Roman","Noto Serif SC",serif;color:#1c2830;white-space:pre-wrap;overflow-wrap:anywhere;letter-spacing:.008em}
.dsa-exam-passage p{margin:0 0 9px}
.dsa-exam-passage p:last-child{margin-bottom:0}
.dsa-cloze-blank{display:inline-block;min-width:46px;padding:0 5px;margin:0 2px;border-bottom:2px solid #775392;color:#5d3b79;font:600 13px/1.9 "Microsoft YaHei UI",sans-serif;text-align:center;background:#f4edfa;border-radius:3px 3px 0 0;vertical-align:baseline;white-space:nowrap}
.dsa-word-bank{display:grid;grid-template-columns:repeat(auto-fill,minmax(156px,1fr));gap:6px 12px;margin-top:12px;padding-top:11px;border-top:1px dashed #cfc2b4}
.dsa-word-bank span{font:14px/1.7 Georgia,"Times New Roman",serif;color:#2a2f36}
.dsa-word-bank b{display:inline-block;min-width:18px;color:#775392;font-weight:700}
.dsa-exam-item{border:1px solid var(--dsa-line-soft);border-radius:6px;background:#fcfaf5;padding:12px 15px;margin:8px 0}
.dsa-exam-item.solved{border-color:#c8b6d7;background:#fbf8fd}
.dsa-exam-item-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px}
.dsa-exam-item-head b{font:600 12px/1.5 Georgia,"Noto Serif SC",serif;letter-spacing:.075em;color:#5d3b79;text-transform:uppercase}
.dsa-exam-question{font:15px/1.92 Georgia,"Times New Roman","Noto Serif SC",serif;color:#1c2830}
.dsa-exam-question p{margin:0 0 7px}
.dsa-exam-question p:last-child{margin-bottom:0}
.dsa-exam-inline-answer{max-width:660px;width:100%;margin-top:8px}
.dsa-exam-inline-answer .dsa-select{max-width:100%;width:100%;font:14px/1.6 Georgia,"Times New Roman",serif}
.dsa-exam-number-row{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
.dsa-exam-number-row label{font-size:12px;color:var(--dsa-muted);min-width:70px}
.dsa-exam-number-row .dsa-select{flex:1;min-width:200px;max-width:520px}
.dsa-exam-open-prompt{font:14.5px/1.95 Georgia,"Times New Roman","Noto Serif SC",serif;color:#1c2830;white-space:pre-wrap;overflow-wrap:anywhere}
.dsa-deps-card{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:11px 15px;margin:0 0 12px;border:1px solid #d6b688;border-left:4px solid #ad6c2f;background:#fbf4e8;color:#4a3420}
.dsa-deps-card.soft{border-color:#c9bea9;border-left-color:#89765c;background:#f8f3e9}
.dsa-deps-copy{min-width:0}.dsa-deps-copy strong{display:block;font:600 13px/1.6 "Microsoft YaHei UI",sans-serif;margin:2px 0}
.dsa-deps-copy p{margin:3px 0 0;font:12px/1.7 "Microsoft YaHei UI",sans-serif;overflow-wrap:anywhere}
.dsa-deps-command{display:block;margin-top:4px;font:11px/1.6 Consolas,monospace;color:#625445;overflow-wrap:anywhere}
.dsa-deps-actions{display:flex;align-items:center;gap:8px;flex:0 0 auto;flex-wrap:wrap}
@media(max-width:760px){.dsa-deps-card{align-items:flex-start;flex-direction:column}}
@media(max-width:760px){.dsa-subject-home{grid-template-columns:1fr}}
`

    async function api(method, path, body) {
      let response
      try {
        response = await fetch(`${API}${path}`, {
          method,
          headers: body === undefined ? undefined : { 'content-type': 'application/json' },
          body: body === undefined ? undefined : JSON.stringify(body),
        })
      } catch {
        throw new Error('与学习档案服务的连接中断了。大文件已改为后台任务，通常不会因耗时长而断连；请刷新后重试，已保存的资料不会丢失。')
      }
      let payload
      try {
        payload = await response.json()
      } catch {
        throw new Error(`插件服务返回了无法解析的响应（HTTP ${response.status}）。`)
      }
      if (!response.ok || payload?.ok === false) throw new Error(payload?.error || `请求失败（HTTP ${response.status}）`)
      return payload
    }

    // Import/reextract can take many minutes (local OCR + multiple model calls).
    // Submit a background job, receive 202 immediately, then poll short GETs.
    async function runBackgroundJob(path, payload, jobId, onProgress) {
      ACTIVE_JOB_ID = jobId
      try {
        const accepted = await api('POST', path, { ...payload, jobId, background: true })
        if (accepted?.result) return accepted.result
        const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
        let misses = 0
        let lastDetail = ''
        for (;;) {
          await wait(650)
          let progress
          try {
            progress = (await api('GET', `/import-progress?jobId=${encodeURIComponent(jobId)}`))?.progress || null
          } catch {
            misses += 1
            if (misses >= 18) throw new Error('暂时读不到后台任务进度，请刷新页面后重试；已导入的资料不会丢失。')
            continue
          }
          if (!progress) {
            misses += 1
            if (misses >= 24) throw new Error('后台任务进度已失效（可能服务刚刚重启），请重新提交；此前已保存的资料不受影响。')
            continue
          }
          misses = 0
          onProgress?.(progress)
          if (progress.state === 'cancelled' || progress.stage === 'cancelled') {
            throw Object.assign(new Error('已停止提取，已保存的旧内容保持不变。'), { cancelled: true })
          }
          if (progress.state === 'error' || progress.stage === 'error') {
            throw new Error(progress.error || progress.detail || '后台任务未完成。')
          }
          if (progress.result) return progress.result
        }
      } finally {
        if (ACTIVE_JOB_ID === jobId) ACTIVE_JOB_ID = ''
      }
    }

    function fileToBase64(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onerror = () => reject(new Error('浏览器无法读取这个文件，请确认文件未被移动或占用。'))
        reader.onload = () => {
          const value = String(reader.result || '')
          const comma = value.indexOf(',')
          if (comma < 0) reject(new Error('文件编码转换失败。'))
          else resolve(value.slice(comma + 1))
        }
        reader.readAsDataURL(file)
      })
    }

    let katexPromise = null

    function loadKatex() {
      if (window.katex?.renderToString) return Promise.resolve(window.katex)
      if (katexPromise) return katexPromise
      katexPromise = new Promise((resolve, reject) => {
        if (!document.querySelector('link[data-dsa-katex]')) {
          const link = document.createElement('link')
          link.rel = 'stylesheet'
          link.href = `${API}/assets/katex.min.css`
          link.dataset.dsaKatex = '1'
          document.head.appendChild(link)
        }
        const finish = () => {
          if (window.katex?.renderToString) resolve(window.katex)
          else reject(new Error('KaTeX 脚本未就绪'))
        }
        let script = document.querySelector('script[data-dsa-katex]')
        if (script) {
          if (script.dataset.dsaFailed) reject(new Error('KaTeX 脚本加载失败'))
          else if (script.dataset.dsaLoaded) finish()
          else {
            script.addEventListener('load', () => { script.dataset.dsaLoaded = '1'; finish() }, { once: true })
            script.addEventListener('error', () => { script.dataset.dsaFailed = '1'; reject(new Error('KaTeX 脚本加载失败')) }, { once: true })
          }
          return
        }
        script = document.createElement('script')
        script.src = `${API}/assets/katex.min.js`
        script.async = true
        script.dataset.dsaKatex = '1'
        script.addEventListener('load', () => { script.dataset.dsaLoaded = '1'; finish() }, { once: true })
        script.addEventListener('error', () => { script.dataset.dsaFailed = '1'; reject(new Error('KaTeX 脚本加载失败')) }, { once: true })
        document.head.appendChild(script)
      }).catch((error) => {
        katexPromise = null
        throw error
      })
      return katexPromise
    }

    function useKatexReady() {
      const [ready, setReady] = useState(() => Boolean(window.katex?.renderToString))
      useEffect(() => {
        if (ready) return undefined
        let alive = true
        loadKatex().then(() => { if (alive) setReady(true) }).catch(() => {})
        return () => { alive = false }
      }, [ready])
      return ready
    }

    function findSingleDollar(source, from) {
      for (let i = from; i < source.length && i - from < 3500; i += 1) {
        if (source[i] === '\\') {
          i += 1
          continue
        }
        if (source[i] === '$') {
          if (source[i + 1] === '$') return -1
          if (/\s/.test(source[i - 1] || '')) return -1
          return i
        }
        if (source[i] === '\n' && source[i + 1] === '\n') return -1
      }
      return -1
    }

    function splitMathText(text) {
      const source = String(text || '')
      const out = []
      let buffer = ''
      let i = 0
      const flush = () => {
        if (buffer) out.push({ type: 'text', value: buffer })
        buffer = ''
      }
      while (i < source.length) {
        if (source[i] === '\\' && source[i + 1] === '$') {
          buffer += '$'
          i += 2
          continue
        }
        if (source[i] === '\\' && (source[i + 1] === '(' || source[i + 1] === '[')) {
          const display = source[i + 1] === '['
          const close = display ? '\\]' : '\\)'
          const end = source.indexOf(close, i + 2)
          if (end >= 0) {
            const value = source.slice(i + 2, end).trim()
            if (value) {
              flush()
              out.push({ type: 'math', value, display })
              i = end + 2
              continue
            }
          }
        }
        if (source[i] === '$') {
          if (source[i + 1] === '$') {
            const end = source.indexOf('$$', i + 2)
            if (end >= 0) {
              const value = source.slice(i + 2, end).trim()
              if (value) {
                flush()
                out.push({ type: 'math', value, display: true })
                i = end + 2
                continue
              }
            }
          } else if (source[i + 1] && !/\s/.test(source[i + 1])) {
            const end = findSingleDollar(source, i + 1)
            if (end >= 0) {
              const value = source.slice(i + 1, end)
              if (value.trim() && value.length <= 3000) {
                flush()
                out.push({ type: 'math', value, display: false })
                i = end + 1
                continue
              }
            }
          }
        }
        buffer += source[i]
        i += 1
      }
      flush()
      return out
    }

    function renderTex(tex, display, ready, key) {
      const source = String(tex || '').trim()
      if (!ready || !window.katex?.renderToString) {
        return h('span', { key, className: `dsa-math-fallback${display ? ' dsa-math-display' : ''}`, 'data-tex': source }, display ? `$$${source}$$` : `$${source}$`)
      }
      try {
        const html = window.katex.renderToString(source, {
          displayMode: Boolean(display),
          throwOnError: false,
          strict: 'ignore',
          trust: false,
          output: 'htmlAndMathml',
        })
        return h('span', {
          key,
          className: `dsa-math${display ? ' dsa-math-display' : ''}`,
          'data-tex': source,
          dangerouslySetInnerHTML: { __html: html },
        })
      } catch {
        return h('code', { key, className: 'dsa-math-fallback', 'data-tex': source }, source)
      }
    }

    function renderMathText(text, ready, keyPrefix = 'm') {
      return splitMathText(text).map((part, index) => part.type === 'math'
        ? renderTex(part.value, part.display, ready, `${keyPrefix}-${index}`)
        : part.value)
    }

    function renderInline(text, ready = false) {
      const source = String(text || '')
      const codeParts = source.split(/(`[^`\n]+`)/g)
      const nodes = []
      codeParts.forEach((part, pi) => {
        if (!part) return
        if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) {
          nodes.push(h('code', { key: `c${pi}` }, part.slice(1, -1)))
          return
        }
        const boldParts = part.split(/(\*\*[^*\n]+\*\*)/g)
        boldParts.forEach((piece, ii) => {
          if (!piece) return
          if (piece.length > 4 && piece.startsWith('**') && piece.endsWith('**')) {
            nodes.push(h('strong', { key: `b${pi}-${ii}` }, renderMathText(piece.slice(2, -2), ready, `b${pi}-${ii}`)))
          } else {
            nodes.push(...renderMathText(piece, ready, `t${pi}-${ii}`))
          }
        })
      })
      return nodes
    }

    function renderMarkdown(source, ready = false) {
      const lines = String(source || '').replace(/\r\n?/g, '\n').split('\n')
      const out = []
      let i = 0
      let key = 0
      const listPattern = /^\s*[-*•]\s+(.*)$/
      const orderedPattern = /^\s*(\d+)[.)]\s+(.*)$/
      const isSpecial = (line) => /^\s*(```|#{1,4}\s|[-*•]\s|\d+[.)]\s|>)/.test(line)
      while (i < lines.length) {
        const line = lines[i]
        if (!line.trim()) {
          i += 1
          continue
        }
        if (/^\s*```/.test(line)) {
          const code = []
          i += 1
          while (i < lines.length && !/^\s*```/.test(lines[i])) {
            code.push(lines[i])
            i += 1
          }
          if (i < lines.length) i += 1
          out.push(h('pre', { key: key++ }, h('code', {}, code.join('\n'))))
          continue
        }
        const heading = /^(#{1,4})\s+(.*)$/.exec(line)
        if (heading) {
          out.push(h(`h${Math.min(4, heading[1].length)}`, { key: key++ }, renderInline(heading[2], ready)))
          i += 1
          continue
        }
        if (listPattern.test(line)) {
          const items = []
          while (i < lines.length && listPattern.test(lines[i])) {
            items.push(h('li', { key: key++ }, renderInline(listPattern.exec(lines[i])[1], ready)))
            i += 1
          }
          out.push(h('ul', { key: key++ }, items))
          continue
        }
        if (orderedPattern.test(line)) {
          const items = []
          while (i < lines.length && orderedPattern.test(lines[i])) {
            items.push(h('li', { key: key++ }, renderInline(orderedPattern.exec(lines[i])[2], ready)))
            i += 1
          }
          out.push(h('ol', { key: key++ }, items))
          continue
        }
        if (/^\s*>\s?/.test(line)) {
          const quoted = []
          while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
            quoted.push(lines[i].replace(/^\s*>\s?/, ''))
            i += 1
          }
          out.push(h('blockquote', { key: key++ }, renderInline(quoted.join(' '), ready)))
          continue
        }
        if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
          out.push(h('hr', { key: key++ }))
          i += 1
          continue
        }
        const paragraph = [line]
        i += 1
        while (i < lines.length && lines[i].trim() && !isSpecial(lines[i])) {
          paragraph.push(lines[i])
          i += 1
        }
        out.push(h('p', { key: key++ }, renderInline(paragraph.join(' '), ready)))
      }
      return h('div', { className: 'dsa-prose' }, out)
    }

    function Markdown({ text, className = '' }) {
      const ready = useKatexReady()
      const content = renderMarkdown(text, ready)
      return className ? h('div', { className: ['dsa-prose', className].filter(Boolean).join(' ') }, content.props.children) : content
    }

    function FormulaBlock({ formula }) {
      const ready = useKatexReady()
      const source = String(formula || '').trim()
      if (!source) return null
      return h('section', { className: 'dsa-formula-block' },
        h('div', { className: 'dsa-kicker' }, 'KEY IDENTITY / 核心公式'),
        h('div', { className: 'dsa-formula-body' }, renderTex(source, true, ready, 'key-formula'))
      )
    }

    function DerivationBlock({ steps }) {
      // New imports are normalized server-side. Strip again at the reader so
      // documents saved by the first encyclopedia build also lose duplicated
      // "1 / 第 1 步" prefixes without rewriting the user's stored material.
      const ordinal = /^\s*(?:(?:第\s*)?\d+\s*步\s*[：:、.\-]?\s*|第?\s*\d+\s*[.)、:：]\s*|步骤\s*\d+\s*[：:、.\-]?\s*|[①-⑨]\s*|[-*•]\s*)/
      const list = (Array.isArray(steps) ? steps : []).map((step) => String(step || '').trim().replace(ordinal, '')).filter(Boolean)
      if (!list.length) return null
      return h('section', { className: 'dsa-derivation-block' },
        h('div', { className: 'dsa-kicker' }, 'DERIVATION / 公式推导'),
        h('ol', { className: 'dsa-derivation-list' }, list.map((step, index) => h('li', { key: index }, h(Markdown, { text: step }))))
      )
    }

    function SubpointsBlock({ items }) {
      const ordinal = /^\s*(?:(?:细讲|要点|细节点|补充说明)\s*\d+\s*[：:、.\-]\s*|第?\s*\d+\s*[.)、:：]\s*|[-*•]\s*)/
      const list = (Array.isArray(items) ? items : []).map((item) => String(item || '').trim().replace(ordinal, '')).filter(Boolean)
      if (!list.length) return null
      return h('section', { className: 'dsa-subpoints-block' },
        h('div', { className: 'dsa-kicker' }, 'DETAILED NOTES / 细讲'),
        h('ol', { className: 'dsa-subpoints-list' }, list.map((item, index) => h('li', { key: index }, h(Markdown, { text: item }))))
      )
    }

    function Spinner() {
      return h('span', { className: 'dsa-spinner', 'aria-hidden': 'true' })
    }

    function formatTime(value) {
      if (!value) return ''
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return ''
      const pad = (n) => String(n).padStart(2, '0')
      return `${date.getMonth() + 1}月${date.getDate()}日 ${pad(date.getHours())}:${pad(date.getMinutes())}`
    }

    function clipLabel(text, max) {
      const s = String(text || '')
      return s.length > max ? `${s.slice(0, max - 1)}…` : s
    }

    function wrapSvgLabel(text, maxChars) {
      const raw = String(text || '')
      if (raw.length <= maxChars) return [raw]
      if (raw.length > maxChars * 2) {
        return [raw.slice(0, maxChars), `${raw.slice(maxChars, maxChars * 2 - 1)}…`]
      }
      // For a two-line Chinese label, split at a natural punctuation mark near
      // the middle rather than leaving an orphaned last character.
      // Both output lines must stay within maxChars. A punctuation split that
      // leaves a long tail would make neighbouring dense-graph captions touch.
      const lowest = Math.max(1, raw.length - maxChars)
      let cut = Math.ceil(raw.length / 2)
      for (let i = maxChars; i >= lowest; i -= 1) {
        if ('、，,；;：:·/—'.includes(raw[i - 1])) {
          cut = i
          break
        }
      }
      return [raw.slice(0, cut), raw.slice(cut)]
    }

    const SUBJECT_META = [
      { id: 'math', name: '数学', latin: 'MATHEMATICA', glyph: '∑', color: '#2d628c', soft: '#e7f0f7', shape: 'circle', note: '以定义—定理—推导为骨架，蓝色圆点表示概念，连线表示推演与依赖。' },
      { id: 'physics', name: '物理', latin: 'PHYSICA', glyph: 'Φ', color: '#a35d2c', soft: '#faeee3', shape: 'diamond', note: '以模型—规律—守恒量串联，赭色菱形标记物理模型，突出过程与条件。' },
      { id: 'english', name: '英语', latin: 'LINGUA', glyph: 'Aa', color: '#775392', soft: '#f0eaf6', shape: 'round', note: '以词法—语篇—表达组织，紫色圆角方块标记语言点，强调层级与辨析。' },
      { id: 'ai', name: '人工智能', latin: 'ARTIFICIAL INTELLIGENCE', glyph: 'AI', color: '#247665', soft: '#e5f2ee', shape: 'hex', note: '以数学基础—模型—工程—前沿分层，青绿六边形标记智能知识点。' },
    ]
    const SUBJECT_BY_ID = Object.fromEntries(SUBJECT_META.map((item, index) => [item.id, { ...item, order: index }]))
    const subjectInfo = (id) => SUBJECT_BY_ID[id] || SUBJECT_BY_ID.ai
    const pointKey = (point) => `${point.subject || 'ai'}::${String(point.name || '').toLowerCase()}`

    function subjectGlyphSvg(subject, size = 14) {
      const meta = subjectInfo(subject)
      const common = { fill: meta.color, stroke: 'none' }
      if (meta.shape === 'circle') return h('svg', { width: size, height: size, viewBox: '0 0 16 16', 'aria-hidden': 'true' }, h('circle', { cx: 8, cy: 8, r: 5.2, ...common }))
      if (meta.shape === 'diamond') return h('svg', { width: size, height: size, viewBox: '0 0 16 16', 'aria-hidden': 'true' }, h('polygon', { points: '8,2 14,8 8,14 2,8', ...common }))
      if (meta.shape === 'round') return h('svg', { width: size, height: size, viewBox: '0 0 16 16', 'aria-hidden': 'true' }, h('rect', { x: 3, y: 3, width: 10, height: 10, rx: 2.3, ...common }))
      return h('svg', { width: size, height: size, viewBox: '0 0 16 16', 'aria-hidden': 'true' }, h('polygon', { points: '4.4,3 11.6,3 14,8 11.6,13 4.4,13 2,8', ...common }))
    }

    function buildGraphModel(documents, subjectFilter = 'all') {
      const byKey = new Map()
      const byName = new Map()
      const pointList = []
      for (const doc of documents) {
        const docSubject = SUBJECT_BY_ID[doc.subject] ? doc.subject : 'ai'
        for (const p of doc.points || []) {
          const subject = SUBJECT_BY_ID[p.subject] ? p.subject : docSubject
          if (subjectFilter !== 'all' && subject !== subjectFilter) continue
          const copy = { ...p, subject, docTitle: doc.title }
          const key = pointKey(copy)
          if (!byKey.has(key)) {
            byKey.set(key, copy)
            pointList.push(copy)
            const named = byName.get(copy.name.toLowerCase()) || []
            named.push(copy)
            byName.set(copy.name.toLowerCase(), named)
          }
        }
      }
      const edges = []
      const seen = new Set()
      for (const doc of documents) {
        const docSubject = SUBJECT_BY_ID[doc.subject] ? doc.subject : 'ai'
        for (const r of doc.relations || []) {
          // A source document can now cover several subjects. Its relation
          // endpoints therefore have to be resolved against the canonical
          // point names first, not against the document-level subject.
          // Prefer a same-document match when another document happens to
          // contain a point with the same display name.
          const pick = (value) => {
            const candidates = byName.get(String(value || '').toLowerCase()) || []
            return candidates.find((p) => p.docTitle === doc.title) || candidates[0]
          }
          const from = pick(r.from)
          const to = pick(r.to)
          if (!from || !to) continue
          const fromKey = pointKey(from)
          const toKey = pointKey(to)
          if (!from || !to || fromKey === toKey) continue
          const subject = from.subject
          if (subjectFilter !== 'all' && (from.subject !== subjectFilter || to.subject !== subjectFilter)) continue
          const key = `${fromKey}\u0000${toKey}\u0000${r.type}`
          if (seen.has(key)) continue
          seen.add(key)
          edges.push({ ...r, fromName: from.name, toName: to.name, fromKey, toKey, subject })
        }
      }
      return { pointList, edges }
    }

    function layoutGraph(points, edges) {
      // A larger canvas is intentional: every node owns a fixed caption cell
      // (about 13 Chinese characters over two lines), so long labels never
      // borrow space from their neighbours. Chapters are packed into rows
      // instead of being squeezed into one horizontal line.
      const CELL_W = 156
      const ROW_STEP = 96
      const BLOCK_GAP = 30
      const ROW_GAP = 38
      const bySubject = new Map()
      points.forEach((p) => {
        const subject = subjectInfo(p.subject).id
        if (!bySubject.has(subject)) bySubject.set(subject, new Map())
        const chapters = bySubject.get(subject)
        const chapter = p.chapter || '未分章'
        if (!chapters.has(chapter)) chapters.set(chapter, [])
        chapters.get(chapter).push(p)
      })
      const ordered = [...bySubject.entries()].sort((a, b) => subjectInfo(a[0]).order - subjectInfo(b[0]).order)
      const maxChapters = Math.max(1, ...ordered.map(([, chapters]) => chapters.size))
      const width = Math.max(1180, Math.min(1960, maxChapters * CELL_W))
      const sidePad = 30
      const available = width - sidePad * 2
      let cursorY = 12
      const bands = []
      const groups = []
      const positions = new Map()
      const nodes = []
      for (const [subject, chapterMap] of ordered) {
        const meta = subjectInfo(subject)
        const blocks = [...chapterMap.entries()].map(([chapter, list]) => {
          const n = list.length
          const subcols = n > 8 ? 3 : n > 4 ? 2 : Math.max(1, n)
          const rows = Math.max(1, Math.ceil(n / subcols))
          return { chapter, list, subcols, rows, width: subcols * CELL_W, height: 84 + (rows - 1) * ROW_STEP }
        })
        const packedRows = []
        for (const block of blocks) {
          const current = packedRows[packedRows.length - 1]
          if (current && current.width + BLOCK_GAP + block.width <= available) {
            current.items.push(block)
            current.width += BLOCK_GAP + block.width
          } else {
            packedRows.push({ items: [block], width: block.width })
          }
        }
        const bandTop = cursorY
        const bandGroups = []
        let rowTop = bandTop + 54
        for (const row of packedRows) {
          let left = sidePad + Math.max(0, (available - row.width) / 2)
          let rowHeight = 0
          for (const block of row.items) {
            const centerX = left + block.width / 2
            const titleY = rowTop + 17
            const group = { subject, chapter: block.chapter, list: block.list, centerX, titleY, colW: block.width, bandTop, bandHeight: 0 }
            bandGroups.push(group)
            groups.push(group)
            block.list.forEach((point, index) => {
              const col = Math.floor(index / block.rows)
              const rowIndex = index % block.rows
              const x = left + CELL_W * (col + 0.5)
              const y = rowTop + 66 + rowIndex * ROW_STEP
              const key = pointKey(point)
              positions.set(key, { x, y })
              nodes.push({ point, key, x, y, labelChars: 12 })
            })
            rowHeight = Math.max(rowHeight, block.height)
            left += block.width + BLOCK_GAP
          }
          rowTop += rowHeight + ROW_GAP
        }
        const bandHeight = rowTop - ROW_GAP - bandTop + 14
        for (const group of bandGroups) group.bandHeight = bandHeight
        bands.push({ subject, meta, top: bandTop, chapters: bandGroups, colW: available, height: bandHeight, count: blocks.reduce((sum, block) => sum + block.list.length, 0) })
        cursorY = bandTop + bandHeight + 18
      }
      const height = Math.max(360, cursorY + 8)
      const degree = new Map()
      for (const edge of edges) {
        degree.set(edge.fromKey, (degree.get(edge.fromKey) || 0) + 1)
        degree.set(edge.toKey, (degree.get(edge.toKey) || 0) + 1)
      }
      return { width, height, bands, groups, nodes, positions, degree, sidePad }
    }

    const EDGE_STYLE = {
      '包含': { color: '#b08345', strokeWidth: 1.55, dash: '', marker: 'dsa-arrow-bronze' },
      '先修': { color: '#3673a5', strokeWidth: 1.45, dash: '7 5', marker: 'dsa-arrow-blue' },
      '易混': { color: '#b05142', strokeWidth: 1.35, dash: '2 4', marker: '' },
      '关联': { color: 'var(--dsa-muted,#808a90)', strokeWidth: 1.25, dash: '6 4 1 4', marker: '' },
    }

    function GraphTab({ documents, english, onPreference, onDailyGenerate, onDailyCheck }) {
      const allModel = useMemo(() => buildGraphModel(documents, 'all'), [documents])
      const wordbooks = useMemo(() => documents.filter((d) => documentSubject(d) === 'english' && d.materialType === 'wordbook'), [documents])
      const totalWords = wordbooks.reduce((n, d) => n + (d.words?.length || 0), 0)
      const availableSubjects = SUBJECT_META.filter((meta) => allModel.pointList.some((p) => subjectInfo(p.subject).id === meta.id) || (meta.id === 'english' && wordbooks.length > 0))
      const [subjectFilter, setSubjectFilter] = useState(() => (wordbooks.length && !allModel.pointList.length ? 'english' : 'all'))
      const [selectedKey, setSelectedKey] = useState('')
      const [hoveredKey, setHoveredKey] = useState('')
      const [view, setView] = useState({ zoom: 1, fx: 0.5, fy: 0.5 })
      const [panning, setPanning] = useState(false)
      const stageRef = useRef(null)
      const geomRef = useRef({ width: 1, height: 1 })
      const dragRef = useRef(null)
      useEffect(() => {
        if (subjectFilter !== 'all' && !availableSubjects.some((item) => item.id === subjectFilter)) setSubjectFilter('all')
        if (subjectFilter === 'all' && !allModel.pointList.length && wordbooks.length) setSubjectFilter('english')
      }, [documents, subjectFilter, wordbooks.length])
      const model = useMemo(() => {
        if (subjectFilter === 'all') return allModel
        return {
          pointList: allModel.pointList.filter((p) => subjectInfo(p.subject).id === subjectFilter),
          edges: allModel.edges.filter((edge) => edge.subject === subjectFilter),
        }
      }, [allModel, subjectFilter])
      const { pointList, edges } = model
      useEffect(() => {
        if (!pointList.some((p) => pointKey(p) === selectedKey)) setSelectedKey(pointList[0] ? pointKey(pointList[0]) : '')
      }, [pointList, selectedKey])
      useEffect(() => {
        setView({ zoom: 1, fx: 0.5, fy: 0.5 })
        setPanning(false)
        dragRef.current = null
      }, [subjectFilter])
      useEffect(() => {
        const el = stageRef.current
        if (!el) return undefined
        const onWheel = (event) => {
          event.preventDefault()
          zoomGraphBy(Math.exp(-event.deltaY * 0.0013), event.clientX, event.clientY)
        }
        el.addEventListener('wheel', onWheel, { passive: false })
        return () => el.removeEventListener('wheel', onWheel)
      }, [subjectFilter, pointList.length])
      const clampGraphCenter = (center, span, total) => {
        if (span >= total) return total / 2
        return Math.max(span / 2, Math.min(total - span / 2, center))
      }
      function zoomGraphBy(factor, clientX, clientY) {
        setView((old) => {
          const { width, height } = geomRef.current
          const zoom = Math.max(0.55, Math.min(4, old.zoom * factor))
          if (Math.abs(zoom - old.zoom) < 0.0001) return old
          const oldW = width / old.zoom
          const oldH = height / old.zoom
          const oldCx = clampGraphCenter(old.fx * width, oldW, width)
          const oldCy = clampGraphCenter(old.fy * height, oldH, height)
          const svg = stageRef.current?.querySelector('svg')
          let px = 0.5
          let py = 0.5
          if (svg && Number.isFinite(clientX) && Number.isFinite(clientY)) {
            const rect = svg.getBoundingClientRect()
            if (rect.width > 0 && rect.height > 0) {
              px = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
              py = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height))
            }
          }
          const anchorX = oldCx + (px - 0.5) * oldW
          const anchorY = oldCy + (py - 0.5) * oldH
          const nextW = width / zoom
          const nextH = height / zoom
          const nextCx = clampGraphCenter(anchorX - (px - 0.5) * nextW, nextW, width)
          const nextCy = clampGraphCenter(anchorY - (py - 0.5) * nextH, nextH, height)
          return { zoom, fx: nextCx / width, fy: nextCy / height }
        })
      }
      function panGraphBy(dx, dy) {
        const svg = stageRef.current?.querySelector('svg')
        if (!svg) return
        const rect = svg.getBoundingClientRect()
        if (rect.width <= 0 || rect.height <= 0) return
        setView((old) => {
          if (old.zoom <= 1) return old
          const { width, height } = geomRef.current
          const spanW = width / old.zoom
          const spanH = height / old.zoom
          const cx = clampGraphCenter(old.fx * width, spanW, width)
          const cy = clampGraphCenter(old.fy * height, spanH, height)
          const nextCx = clampGraphCenter(cx - dx * spanW / rect.width, spanW, width)
          const nextCy = clampGraphCenter(cy - dy * spanH / rect.height, spanH, height)
          return { ...old, fx: nextCx / width, fy: nextCy / height }
        })
      }
      function resetGraphView() {
        setView({ zoom: 1, fx: 0.5, fy: 0.5 })
      }
      function onGraphPointerDown(event) {
        // A node (circle or caption) is a selection target, not a drag handle.
        // Capturing the pointer on the SVG here used to swallow clicks while
        // zoomed in, leaving the explanation panel stuck on the old node.
        if (event.target?.closest?.('[data-graph-node]')) return
        if (event.button !== 0 || view.zoom <= 1) return
        event.preventDefault()
        event.currentTarget.setPointerCapture?.(event.pointerId)
        dragRef.current = { x: event.clientX, y: event.clientY }
        setPanning(true)
      }
      function onGraphPointerMove(event) {
        const drag = dragRef.current
        if (!drag) return
        const dx = event.clientX - drag.x
        const dy = event.clientY - drag.y
        dragRef.current = { x: event.clientX, y: event.clientY }
        panGraphBy(dx, dy)
      }
      function onGraphPointerUp(event) {
        if (!dragRef.current) return
        event.currentTarget.releasePointerCapture?.(event.pointerId)
        dragRef.current = null
        setPanning(false)
      }
      const subjectChips = h('div', { className: 'dsa-subject-filter', role: 'group', 'aria-label': '按学科筛选知识图谱' },
        h('button', { type: 'button', className: `dsa-subject-chip${subjectFilter === 'all' ? ' active' : ''}`, style: { '--chip': '#1c4d6f' }, onClick: () => { setSubjectFilter('all'); setHoveredKey('') } }, '全部学科 ', h('b', {}, allModel.pointList.length)),
        availableSubjects.map((meta) => h('button', {
          key: meta.id, type: 'button', className: `dsa-subject-chip${subjectFilter === meta.id ? ' active' : ''}`, style: { '--chip': meta.color }, title: meta.note,
          onClick: () => { setSubjectFilter(meta.id); setHoveredKey(''); setSelectedKey('') },
        }, subjectGlyphSvg(meta.id, 12), meta.name, ' ', h('b', {}, meta.id === 'english' ? totalWords : allModel.pointList.filter((p) => subjectInfo(p.subject).id === meta.id).length)))
      )
      if (!allModel.pointList.length && !wordbooks.length) {
        return h('div', { className: 'dsa-card dsa-empty' },
          h('div', { className: 'dsa-empty-mark' }, '◇'),
          h('h3', {}, '图谱等待第一份资料'),
          h('p', {}, '导入文件后，知识点之间的包含、先修、关联与易混会在这里展开。数学用蓝色圆点、物理用赭色菱形、英语用紫色圆角方块、人工智能用青绿六边形表示；只有模型给出依据的显式关系会被绘制。'))
      }
      if (subjectFilter === 'english') {
        return h('div', {}, subjectChips, h(EnglishWordbookPanel, { documents, english, onPreference, onDailyGenerate, onDailyCheck }))
      }
      if (!pointList.length) {
        return h('div', {}, subjectChips, h('div', { className: 'dsa-card dsa-empty' }, h('h3', {}, '该学科暂无知识点'), h('p', {}, '请切换其他学科，或回到资料库导入相应材料。')))
      }
      const layout = layoutGraph(pointList, edges)
      const { width, height, bands, groups, nodes, positions, degree, sidePad } = layout
      geomRef.current = { width, height }
      const viewportW = width / view.zoom
      const viewportH = height / view.zoom
      const viewportX = clampGraphCenter(view.fx * width, viewportW, width) - viewportW / 2
      const viewportY = clampGraphCenter(view.fy * height, viewportH, height) - viewportH / 2
      // Selection is explicit: hovering another node only previews relationship
      // emphasis, it never takes ownership of the explanation panel.
      const activePoint = pointList.find((p) => pointKey(p) === selectedKey) || pointList[0]
      const activeKey = pointKey(activePoint)
      const activeMeta = subjectInfo(activePoint.subject)
      const neighbors = new Set()
      for (const edge of edges) {
        if (edge.fromKey === activeKey) neighbors.add(edge.toKey)
        if (edge.toKey === activeKey) neighbors.add(edge.fromKey)
      }
      const activeRelations = edges.filter((edge) => edge.fromKey === activeKey || edge.toKey === activeKey)
      const counts = {}
      for (const edge of edges) counts[edge.type] = (counts[edge.type] || 0) + 1
      const svgChildren = [
        h('defs', { key: 'defs' },
          ...[
            ['dsa-arrow-bronze', '#b08345'],
            ['dsa-arrow-blue', '#3673a5'],
          ].map(([id, color]) => h('marker', { key: id, id, viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '6', markerHeight: '6', orient: 'auto-start-reverse' }, h('path', { d: 'M 0 1 L 9 5 L 0 9', fill: 'none', stroke: color, strokeWidth: '1.6' }))),
          h('pattern', { key: 'dots', id: 'dsa-dots', width: '18', height: '18', patternUnits: 'userSpaceOnUse' }, h('circle', { cx: '1.2', cy: '1.2', r: '1', fill: 'var(--dsa-line)', opacity: '0.42' })),
        ),
        h('rect', { key: 'bg', x: '0', y: '0', width, height, fill: 'url(#dsa-dots)' }),
      ]
      bands.forEach((band, bi) => {
        const meta = band.meta
        svgChildren.push(h('rect', { key: `band${bi}`, x: 6, y: band.top, width: width - 12, height: band.height, rx: 10, fill: meta.soft, opacity: 0.56, stroke: meta.color, strokeOpacity: 0.2, strokeWidth: 0.9 }))
        svgChildren.push(h('rect', { key: `band-rule${bi}`, x: 6, y: band.top, width: 5, height: band.height, rx: 2.5, fill: meta.color, opacity: 0.9 }))
        svgChildren.push(h('text', { key: `subject${bi}`, x: sidePad, y: band.top + 25, fill: meta.color, fontSize: '11.5', fontWeight: '750', letterSpacing: '.06em' }, h('title', {}, meta.note), `${meta.glyph}  ${meta.name}  /  ${meta.latin}`))
        svgChildren.push(h('text', { key: `subject-count${bi}`, x: width - sidePad, y: band.top + 25, textAnchor: 'end', fill: meta.color, opacity: 0.8, fontSize: '10', letterSpacing: '.03em' }, `${band.count} 个知识点 · ${band.chapters.length} 个章节`))
        svgChildren.push(h('line', { key: `band-sep${bi}`, x1: sidePad, y1: band.top + 34, x2: width - sidePad, y2: band.top + 34, stroke: meta.color, strokeOpacity: 0.24, strokeWidth: 0.8 }))
        band.chapters.forEach((group, gi) => {
          const leaf = group.chapter.split('/').filter(Boolean).pop() || group.chapter
          svgChildren.push(h('text', { key: `chapter${bi}-${gi}`, x: group.centerX, y: group.titleY, textAnchor: 'middle', fill: 'var(--dsa-ink)', fontSize: '11.5', fontWeight: '650', letterSpacing: '.02em' }, h('title', {}, group.chapter), clipLabel(leaf, Math.max(10, Math.floor(group.colW / 13)))))
          const tick = Math.min(58, group.colW * 0.24)
          svgChildren.push(h('line', { key: `chapter-rule${bi}-${gi}`, x1: group.centerX - tick, y1: group.titleY + 9, x2: group.centerX + tick, y2: group.titleY + 9, stroke: meta.color, strokeOpacity: 0.42, strokeWidth: 0.9 }))
        })
      })
      edges.forEach((edge, ei) => {
        const a = positions.get(edge.fromKey)
        const b = positions.get(edge.toKey)
        if (!a || !b) return
        const style = EDGE_STYLE[edge.type] || EDGE_STYLE['关联']
        const incident = edge.fromKey === activeKey || edge.toKey === activeKey
        const dx = b.x - a.x
        const dy = b.y - a.y
        const dist = Math.max(1, Math.hypot(dx, dy))
        const r1 = (degree.get(edge.fromKey) || 0) > 4 ? 14 : 12.5
        const r2 = r1 + 4
        const dimmed = Boolean(hoveredKey) && !incident
        const sameRow = Math.abs(dy) < 1
        if (sameRow) {
          // Nodes in one horizontal row keep their captions below. Route
          // relations as arches above the nodes so an arrow never cuts through
          // another knowledge point's caption.
          const direction = Math.sign(dx) || 1
          const across = Math.min(0.58, r1 / Math.abs(dx))
          const startY = a.y - Math.sqrt(Math.max(0, r1 * r1 - (r1 * across) * (r1 * across)))
          const endY = b.y - Math.sqrt(Math.max(0, r2 * r2 - (r2 * across) * (r2 * across)))
          const arch = 24 + Math.abs(dx) * 0.04
          const controlX = (a.x + b.x) / 2
          const controlY = (a.y + b.y) / 2 - arch * 2.2
          svgChildren.push(h('path', {
            key: `edge${ei}`,
            d: `M ${a.x + direction * r1 * across} ${startY} Q ${controlX} ${controlY} ${b.x - direction * r2 * across} ${endY}`,
            fill: 'none',
            stroke: style.color,
            strokeWidth: incident ? style.strokeWidth + 0.65 : style.strokeWidth,
            strokeDasharray: style.dash || undefined,
            strokeLinecap: 'round',
            markerEnd: style.marker ? `url(#${style.marker})` : undefined,
            opacity: dimmed ? 0.06 : incident ? 0.95 : hoveredKey ? 0.12 : 0.32,
          }))
        } else {
          svgChildren.push(h('line', {
            key: `edge${ei}`,
            x1: a.x + (dx / dist) * (incident ? r1 + 2 : r1),
            y1: a.y + (dy / dist) * (incident ? r1 + 2 : r1),
            x2: b.x - (dx / dist) * r2,
            y2: b.y - (dy / dist) * r2,
            stroke: style.color,
            strokeWidth: incident ? style.strokeWidth + 0.65 : style.strokeWidth,
            strokeDasharray: style.dash || undefined,
            markerEnd: style.marker ? `url(#${style.marker})` : undefined,
            opacity: dimmed ? 0.06 : incident ? 0.95 : hoveredKey ? 0.12 : 0.32,
          }))
        }
      })
      nodes.forEach(({ point, key, x, y, labelChars }, ni) => {
        const meta = subjectInfo(point.subject)
        const isActive = key === activeKey
        const dim = Boolean(hoveredKey) && !isActive && !neighbors.has(key)
        const deg = degree.get(key) || 0
        const r = deg > 4 ? 14 : 12.5
        const lines = wrapSvgLabel(point.name, labelChars)
        const fill = isActive ? meta.color : '#fffdf8'
        const stroke = meta.color
        const sw = isActive ? 2.2 : 1.5
        let shape
        if (meta.shape === 'circle') {
          shape = h('circle', { cx: x, cy: y, r, fill, stroke, strokeWidth: sw })
        } else if (meta.shape === 'diamond') {
          const rr = r * 1.14
          shape = h('polygon', { points: `${x},${y - rr} ${x + rr},${y} ${x},${y + rr} ${x - rr},${y}`, fill, stroke, strokeWidth: sw, strokeLinejoin: 'round' })
        } else if (meta.shape === 'round') {
          shape = h('rect', { x: x - r * 0.92, y: y - r * 0.92, width: r * 1.84, height: r * 1.84, rx: 3.4, fill, stroke, strokeWidth: sw })
        } else {
          const rr = r * 1.06
          shape = h('polygon', { points: `${x - rr},${y} ${x - rr * 0.52},${y - rr * 0.9} ${x + rr * 0.52},${y - rr * 0.9} ${x + rr},${y} ${x + rr * 0.52},${y + rr * 0.9} ${x - rr * 0.52},${y + rr * 0.9}`, fill, stroke, strokeWidth: sw, strokeLinejoin: 'round' })
        }
        const labelY = y + r * (meta.shape === 'diamond' ? 1.27 : 1.06) + 12
        svgChildren.push(h('g', {
          key: `node${ni}`,
          'data-graph-node': key,
          role: 'button',
          tabIndex: 0,
          'aria-label': `${meta.name} · ${point.name}`,
          opacity: dim ? 0.3 : 1,
          style: { cursor: 'pointer' },
          onMouseEnter: () => setHoveredKey(key),
          onMouseLeave: () => setHoveredKey(''),
          onClick: () => setSelectedKey(key),
          onKeyDown: (event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              setSelectedKey(key)
            }
          },
        },
          h('title', {}, `${meta.name} · ${point.name}`),
          h('circle', { cx: x, cy: y, r: r + 6, fill: 'transparent' }),
          shape,
          isActive ? h('circle', { cx: x, cy: y, r: 2.5, fill: '#ffffff', opacity: 0.92, pointerEvents: 'none' }) : null,
          lines.map((line, li) => h('text', {
            key: li,
            x,
            y: labelY + li * 13,
            textAnchor: 'middle',
            fill: isActive ? meta.color : 'var(--dsa-ink)',
            fontSize: '11.5',
            fontWeight: isActive ? '700' : '500',
          }, line))
        ))
      })
      return h('div', {},
        subjectChips,
        h('div', { className: 'dsa-graph-toolbar' },
          h('div', { className: 'dsa-legend' },
            h('span', { className: 'dsa-legend-item' }, h('i', { className: 'dsa-legend-line', style: { borderTopColor: '#b08345', borderTopStyle: 'solid' } }), `包含 ${counts['包含'] || 0}`),
            h('span', { className: 'dsa-legend-item' }, h('i', { className: 'dsa-legend-line', style: { borderTopColor: '#3673a5', borderTopStyle: 'dashed' } }), `先修 ${counts['先修'] || 0}`),
            h('span', { className: 'dsa-legend-item' }, h('i', { className: 'dsa-legend-line', style: { borderTopColor: '#b05142', borderTopStyle: 'dotted' } }), `易混 ${counts['易混'] || 0}`),
            h('span', { className: 'dsa-legend-item' }, h('i', { className: 'dsa-legend-line', style: { borderTopColor: 'var(--dsa-muted)', borderTopStyle: 'dashed' } }), `关联 ${counts['关联'] || 0}`),
          ),
          h('span', { className: 'dsa-kicker' }, `${pointList.length} 个知识点 · ${edges.length} 条显式关系 · ${groups.length} 个章节`)
        ),
        h('div', { className: 'dsa-card', style: { padding: '9px 13px', marginBottom: '9px', fontSize: '11.5px', color: 'var(--dsa-muted)', lineHeight: 1.65 } },
          h('span', { className: 'dsa-subject-key', style: { color: activeMeta.color, fontWeight: '700' } }, subjectGlyphSvg(activeMeta.id, 12), activeMeta.name),
          '：', activeMeta.note, ' 实心节点为当前选中。滚轮缩放；放大后按住画布拖动，右上角可放大、缩小或复位。'
        ),
        h('div', { className: 'dsa-graph-grid' },
          h('div', { className: 'dsa-card dsa-graph-stage' },
            h('div', { className: `dsa-graph-viewport${panning ? ' panning' : ''}`, ref: stageRef },
              h('svg', {
                width, height,
                viewBox: `${viewportX} ${viewportY} ${viewportW} ${viewportH}`,
                role: 'img',
                'aria-label': `${subjectFilter === 'all' ? '四学科' : activeMeta.name}知识点关系图谱`,
                onPointerDown: onGraphPointerDown,
                onPointerMove: onGraphPointerMove,
                onPointerUp: onGraphPointerUp,
                onPointerCancel: onGraphPointerUp,
                onLostPointerCapture: () => { dragRef.current = null; setPanning(false) },
              }, svgChildren),
              h('div', { className: 'dsa-graph-zoom', role: 'group', 'aria-label': '图谱缩放与复位' },
                h('button', { type: 'button', title: '缩小图谱', 'aria-label': '缩小图谱', disabled: view.zoom <= 0.5501, onClick: () => zoomGraphBy(1 / 1.25) }, '−'),
                h('span', { title: '当前缩放比例' }, `${Math.round(view.zoom * 100)}%`),
                h('button', { type: 'button', title: '放大图谱', 'aria-label': '放大图谱', disabled: view.zoom >= 3.999, onClick: () => zoomGraphBy(1.25) }, '+'),
                h('button', { type: 'button', title: '恢复完整图谱', onClick: resetGraphView }, '复位')
              ),
              h('div', { className: 'dsa-graph-zoom-hint' }, view.zoom > 1 ? '按住画布拖动 · 滚轮缩放' : '滚轮或按钮放大，放大后可拖动')
            )
          ),
          h('aside', { className: 'dsa-card dsa-point-panel' },
            h('div', { className: 'dsa-kicker' }, 'NODE NOTE / 知识点释义'),
            h('h3', {}, activePoint.name),
            h('div', { className: 'dsa-meta-line' },
              h('span', { className: 'dsa-chip', style: { color: activeMeta.color, borderColor: activeMeta.color, background: activeMeta.soft } }, `${activeMeta.glyph} ${activeMeta.name}`),
              h('span', {}, `章节：${activePoint.chapter || '未分章'}`),
              activePoint.docTitle ? h('span', {}, `来自《${activePoint.docTitle}》`) : null
            ),
            activePoint.definition ? h('div', { className: 'dsa-point-section' }, h('h4', {}, '定义 DEFINITION'), h(Markdown, { text: activePoint.definition })) : null,
            activePoint.subpoints?.length ? h(SubpointsBlock, { items: activePoint.subpoints }) : null,
            activePoint.keyFormula ? h(FormulaBlock, { formula: activePoint.keyFormula }) : null,
            activePoint.derivation?.length ? h(DerivationBlock, { steps: activePoint.derivation }) : null,
            activePoint.why ? h('div', { className: 'dsa-point-section' }, h('h4', {}, '理解要点 WHY'), h('div', { style: { fontSize: '12.3px', color: 'var(--dsa-muted)' } }, h(Markdown, { text: activePoint.why }))) : null,
            activePoint.tags?.length ? h('div', { className: 'dsa-tags' }, activePoint.tags.map((tag) => h('span', { key: tag, className: 'dsa-tag' }, `# ${tag}`))) : null,
            h('div', { className: 'dsa-point-section' },
              h('h4', {}, '显式关系 RELATIONS'),
              activeRelations.length === 0 ? h('div', { className: 'dsa-meta-line' }, '这个知识点暂无有依据的显式关系。') : activeRelations.map((rel) => {
                const outgoing = rel.fromKey === activeKey
                const other = outgoing ? rel.toName : rel.fromName
                return h('div', { className: 'dsa-rel', key: rel.id || `${rel.fromKey}-${rel.toKey}-${rel.type}` },
                  h('b', {}, `${rel.type} ${outgoing ? '→' : '←'} ${other}`),
                  rel.evidence ? h('small', {}, rel.evidence) : null
                )
              })
            )
          )
        )
      )
    }

    function documentSubject(doc) {
      if (!doc) return ''
      if (doc.materialType === 'wordbook' || doc.materialType === 'qbank') return 'english'
      const direct = String(doc.subject || '').toLowerCase()
      if (SUBJECT_BY_ID[direct]) return direct
      const first = Array.isArray(doc.points) && doc.points[0]
      if (first) {
        const raw = String(first.subject || '').toLowerCase()
        if (SUBJECT_BY_ID[raw]) return raw
        const unit = String(first.unitId || '')
        for (const meta of SUBJECT_META) {
          if (unit.startsWith(`${meta.id}.`) || (first.tags || []).includes(meta.name)) return meta.id
        }
      }
      return 'other'
    }

    function wordOrderKey(word, seed) {
      let hash = 2166136261 ^ Number(seed || 1)
      for (const ch of String(word || '').toLowerCase()) { hash ^= ch.charCodeAt(0); hash = Math.imul(hash, 16777619) }
      return hash >>> 0
    }

    function orderedWordbookWords(doc, layout, seed) {
      const words = Array.isArray(doc?.words) ? [...doc.words] : []
      if (layout === 'random') return words.map((w, i) => ({ ...w, _order: wordOrderKey(`${w.word}|${w.id || i}`, seed) })).sort((a, b) => a._order - b._order || String(a.word).localeCompare(String(b.word)))
      return words.sort((a, b) => String(a.word || '').localeCompare(String(b.word || ''), 'en', { sensitivity: 'base' }) || String(a.word).localeCompare(String(b.word)))
    }

    function englishQuestionOptions(q) {
      if (Array.isArray(q.options) && q.options.length) return q.options.map((o, i) => typeof o === 'string' ? { key: String.fromCharCode(65 + i), text: o } : { key: String(o.key || String.fromCharCode(65 + i)), text: String(o.text || '') })
      if (q.type === 'judge') return [{ key: '对', text: '对 / 正确' }, { key: '错', text: '错 / 错误' }]
      return []
    }

    function englishQuestionKind(q) {
      if (q.type === 'single' || q.type === 'multiple' || q.type === 'judge') return q.type
      return 'open'
    }

    function englishChoiceCorrect(q, selected) {
      const keys = (Array.isArray(q.answerKeys) ? q.answerKeys : []).map((x) => String(x).toUpperCase())
      const got = (Array.isArray(selected) ? selected : []).map((x) => String(x).toUpperCase())
      if (!keys.length || !got.length) return false
      return got.length === keys.length && [...got].sort().every((x, i) => x === [...keys].sort()[i])
    }

    function EnglishDailyPanel({ documents, english, onGenerate, onCheck }) {
      const wordbooks = documents.filter((d) => documentSubject(d) === 'english' && d.materialType === 'wordbook')
      const session = english?.sessions?.[0] || null
      const sessionBook = wordbooks.find((b) => session?.docIds?.includes(b.id))
      const [docId, setDocId] = useState(sessionBook?.id || wordbooks[0]?.id || '')
      const [count, setCount] = useState(session?.count || 10)
      const [mode, setMode] = useState(session?.mode === 'sequential' ? 'sequential' : 'random')
      const [busy, setBusy] = useState('')
      const [localError, setLocalError] = useState('')
      const [revealed, setRevealed] = useState({})
      useEffect(() => { if (!wordbooks.some((b) => b.id === docId)) setDocId(wordbooks[0]?.id || '') }, [documents, docId])
      useEffect(() => { setRevealed({}) }, [session?.id])
      if (!wordbooks.length) return h('div', { className: 'dsa-daily-window' },
        h('div', { className: 'dsa-kicker' }, 'DAILY RECITATION / 每日背诵'),
        h('h3', {}, '还没有英语单词书'),
        h('p', {}, '导入英语单词书（CSV / TSV / Markdown 表格或每行“单词 + 释义”）后，这里会按你的设置生成每日背诵清单。')
      )
      async function generate(bookId = docId) {
        if (busy) return
        setBusy('generate'); setLocalError('')
        try { await onGenerate({ docId: bookId || 'all', count: Number(count), mode }) }
        catch (err) { setLocalError(err.message) }
        finally { setBusy('') }
      }
      async function mark(word, known) {
        if (busy || !session) return
        setBusy(word.key); setLocalError('')
        try { await onCheck({ sessionId: session.id, key: word.key, known }) }
        catch (err) { setLocalError(err.message) }
        finally { setBusy('') }
      }
      const checked = session ? session.words.filter((w) => session.checks?.[w.key]) : []
      const knownCount = checked.filter((w) => session.checks[w.key].known).length
      return h('div', { className: 'dsa-daily-window' },
        h('div', { className: 'dsa-kicker' }, 'DAILY RECITATION / 每日背诵与检测'),
        h('h3', {}, '今天背哪些词？'),
        h('p', {}, '自选词量，随机抽词优先复习未掌握词；顺序模式按书本词序推进到下一组。保留音标、词性和例句，不把英语单词强行画成逻辑关系图。'),
        h('div', { className: 'dsa-english-toolbar', style: { padding: '10px 0 0', marginBottom: '4px', background: 'transparent', border: 0 } },
          h('label', {}, '单词书', h('select', { className: 'dsa-select', 'aria-label': '选择英语单词书', value: docId, onChange: (e) => { const bookId = e.target.value; setDocId(bookId); generate(bookId) } }, wordbooks.map((b) => h('option', { key: b.id, value: b.id }, `${b.title || b.name}（${b.words?.length || 0} 词）`)))),
          h('label', {}, '本次词量', h('input', { className: 'dsa-input', type: 'number', min: 1, max: 200, value: count, 'aria-label': '本次检测单词量', onChange: (e) => setCount(Math.max(1, Math.min(200, Number(e.target.value) || 1))) })),
          h('label', {}, '出词方式', h('select', { className: 'dsa-select', 'aria-label': '出词方式', value: mode, onChange: (e) => setMode(e.target.value) }, h('option', { value: 'random' }, '随机抽取'), h('option', { value: 'sequential' }, '按词序依次生成'))),
          h('button', { type: 'button', className: 'dsa-button primary', disabled: Boolean(busy) || !wordbooks.length, onClick: generate }, busy === 'generate' ? h(React.Fragment, {}, h(Spinner), '生成中…') : session ? '重新生成今日检测' : '生成今日检测')
        ),
        localError ? h('div', { className: 'dsa-alert error', role: 'alert' }, localError) : null,
        session ? h('div', { style: { marginTop: '9px' } },
          h('div', { className: 'dsa-daily-meta' }, h('span', { className: 'dsa-chip accent' }, `今日清单 · ${session.count} 词`), h('span', {}, session.mode === 'sequential' ? '顺序生成' : '随机抽取'), h('span', {}, `已检测 ${checked.length}/${session.count}`), h('span', {}, `记住 ${knownCount} · 待复习 ${checked.length - knownCount}`)),
          h('div', { className: 'dsa-daily-words' }, session.words.map((w, wi) => {
            const check = session.checks?.[w.key]
            const open = Boolean(check) || Boolean(revealed[w.key])
            return h('article', { key: w.key, className: 'dsa-daily-word' },
              h('div', { className: 'dsa-daily-meta', style: { margin: '0 0 3px' } }, h('span', {}, `#${String(wi + 1).padStart(2, '0')}`), h('span', {}, w.docTitle || '单词书')),
              h('h4', {}, w.word), w.phonetic ? h('span', { className: 'dsa-word-phonetic' }, w.phonetic) : null,
              !open ? h('button', { type: 'button', className: 'dsa-button small', disabled: Boolean(busy), onClick: () => setRevealed((old) => ({ ...old, [w.key]: true })) }, '显示释义并自测') : h('div', {},
                h('div', { className: 'dsa-word-answer' }, h('b', { style: { color: '#775392', marginRight: '5px' } }, w.partOfSpeech || ''), w.meaning || '' , w.example ? h('div', { className: 'dsa-word-example' }, w.example) : null),
                check ? h('div', { className: 'dsa-daily-meta' }, h('span', { className: `dsa-chip${check.known ? ' ok' : ''}` }, check.known ? '✓ 记住了，移出待复习' : '↺ 没记住，加入待复习')) : h('div', { className: 'dsa-feedback' },
                  h('button', { type: 'button', className: 'dsa-button primary small', disabled: Boolean(busy), onClick: () => mark(w, true) }, '记住了'),
                  h('button', { type: 'button', className: 'dsa-button small', disabled: Boolean(busy), onClick: () => mark(w, false) }, '还没记住 · 再复习')
                )
              )
            )
          }))
        ) : h('div', { className: 'dsa-note', style: { marginTop: '8px' } }, '设置词量和方式后点击「生成今日检测」。每天生成一次清单；检测结果只用于背诵与复习，不改变知识图谱的逻辑关系。')
      )
    }

    function EnglishWordbookPanel({ documents, english, onPreference, onDailyGenerate, onDailyCheck }) {
      const wordbooks = documents.filter((d) => documentSubject(d) === 'english' && d.materialType === 'wordbook')
      const layout = english?.prefs?.wordLayout === 'random' ? 'random' : 'az'
      const seed = english?.prefs?.shuffleSeed || 1
      const totalWords = wordbooks.reduce((n, d) => n + (d.words?.length || 0), 0)
      async function setLayout(next) {
        try { await onPreference(next) } catch (err) { /* workspace surfaces the error */ }
      }
      if (!wordbooks.length) return h('div', { className: 'dsa-card dsa-empty' }, h('div', { className: 'dsa-empty-mark' }, 'Aa'), h('h3', {}, '还没有英语单词书'), h('p', {}, '导入英语单词书后，这里会以普通词汇表呈现，可按 A–Z 顺序或随机排版背诵，并在上方生成每日检测。'))
      return h('div', {},
        h('section', { className: 'dsa-card dsa-english-section' },
          h('div', { className: 'dsa-kicker' }, 'ENGLISH LEXICON / 英语单词书'),
          h('h2', {}, '按单词本的方式，逐词记住'),
          h('p', {}, `共 ${wordbooks.length} 本单词书、${totalWords} 个词条。英语不以定义—定理的逻辑图组织，而是保留音标、词性、释义和例句，按字母顺序或随机顺序呈现。`)
        ),
        h(EnglishDailyPanel, { documents: wordbooks, english, onGenerate: onDailyGenerate, onCheck: onDailyCheck }),
        h('div', { className: 'dsa-word-tools' },
          h('div', { className: 'dsa-subject-filter', role: 'group', 'aria-label': '英语单词排版方式' },
            h('button', { type: 'button', className: `dsa-subject-chip${layout === 'az' ? ' active' : ''}`, style: { '--chip': '#775392' }, onClick: () => setLayout('az') }, 'A → Z 顺序排版'),
            h('button', { type: 'button', className: `dsa-subject-chip${layout === 'random' ? ' active' : ''}`, style: { '--chip': '#775392' }, onClick: () => setLayout('random') }, '随机排版'),
            h('button', { type: 'button', className: 'dsa-button small', title: '随机排版下重新打乱顺序', onClick: () => setLayout('random') }, '↻ 重新打乱')
          ),
          h('span', { className: 'dsa-kicker' }, layout === 'az' ? '按首字母 A–Z 排列' : '随机打乱 · 每次可重新排版')
        ),
        wordbooks.map((doc) => {
          const words = orderedWordbookWords(doc, layout, seed)
          let lastLetter = ''
          return h('section', { key: doc.id, className: 'dsa-card dsa-english-section' },
            h('div', { className: 'dsa-panel-head' }, h('div', {}, h('div', { className: 'dsa-kicker' }, 'WORD BOOK / 单词书'), h('h3', {}, doc.title || doc.name)), h('span', { className: 'dsa-count' }, `${doc.words?.length || 0} 词`)),
            h('div', { className: 'dsa-word-scroll' }, h('div', { className: 'dsa-word-grid' }, words.map((w) => {
              const letter = (/^[A-Za-z]/.test(w.word || '') ? w.word[0].toUpperCase() : '#')
              const showLetter = layout === 'az' && letter !== lastLetter
              if (showLetter) lastLetter = letter
              return h(React.Fragment, { key: w.id || w.word },
                showLetter ? h('div', { className: 'dsa-letter-head', style: { gridColumn: '1 / -1', width: '100%' } }, letter) : null,
                h('article', { className: 'dsa-word-card' },
                  h('h4', {}, w.word),
                  w.phonetic ? h('span', { className: 'dsa-word-phonetic' }, w.phonetic) : null,
                  h('div', { className: 'dsa-word-meaning' }, w.partOfSpeech ? h('b', {}, w.partOfSpeech) : null, w.meaning || ''),
                  w.example ? h('div', { className: 'dsa-word-example' }, w.example) : null
                )
              )
            })))
          )
        })
      )
    }

    function EnglishPassage({ text, options }) {
      const parts = String(text || '').split(/(（\d{2}）_{2,})/g)
      return h(React.Fragment, {},
        h('div', { className: 'dsa-exam-passage' }, parts.map((part, i) => /^（\d{2}）/.test(part)
          ? h('span', { key: i, className: 'dsa-cloze-blank' }, part)
          : part)),
        options?.length ? h('div', { className: 'dsa-word-bank', 'aria-label': '选词填空词库' }, options.map((opt) => h('span', { key: opt.key }, h('b', {}, `${opt.key})`), opt.text))) : null
      )
    }

    function EnglishBankPanel({ documents, attempts = [], onAttempt }) {
      const banks = documents.filter((d) => documentSubject(d) === 'english' && d.materialType === 'qbank')
      const [bankId, setBankId] = useState(banks[0]?.id || '')
      const [examKey, setExamKey] = useState('')
      const [section, setSection] = useState('all')
      const [answers, setAnswers] = useState({})
      const [revealed, setRevealed] = useState({})
      const [busyId, setBusyId] = useState('')
      const [localError, setLocalError] = useState('')
      useEffect(() => { if (!banks.some((b) => b.id === bankId)) setBankId(banks[0]?.id || '') }, [documents, bankId])
      const bank = banks.find((b) => b.id === bankId) || banks[0]
      const allQuestions = bank?.questions || []
      const examOptions = []
      for (const q of allQuestions) {
        const key = q.examKey || '__general'
        if (!examOptions.some((x) => x.key === key)) examOptions.push({ key, label: q.examTitle || q.examKey || '综合题库' })
      }
      const activeExam = examOptions.some((x) => x.key === examKey) ? examKey : (examOptions[0]?.key || '')
      useEffect(() => { setExamKey(''); setSection('all') }, [bankId])
      const examQuestions = allQuestions.filter((q) => (q.examKey || '__general') === activeExam)
      const sections = [...new Set(examQuestions.map((q) => q.section || '综合练习'))]
      const questions = examQuestions.filter((q) => section === 'all' || (q.section || '综合练习') === section)
      if (!banks.length) return h('div', { className: 'dsa-card dsa-empty' },
        h('div', { className: 'dsa-empty-mark' }, 'Aa'),
        h('h3', {}, '英语题库还没有导入'),
        h('p', {}, '导入英语题库（含题干、选项 A–D、答案和解析的 CSV / TSV / Markdown 表格，或编号题文本），系统会自动把它分流到英语专项练习，而不是当成知识点交给模型生成逻辑图。')
      )
      const doneCount = allQuestions.filter((q) => attempts.some((a) => a.docId === bank.id && a.questionId === q.id)).length
      async function record(q, correct, response) {
        if (busyId) return
        setBusyId(q.id); setLocalError('')
        try { await onAttempt(bank.id, q.id, correct, response || '') }
        catch (err) { setLocalError(err.message) }
        finally { setBusyId('') }
      }
      const groups = []
      for (const q of questions) {
        const key = q.passageId || q.id
        let group = groups.find((g) => g.key === key)
        if (!group) { group = { key, passage: q.passage || '', title: q.passageTitle || '', options: q.section === '选词填空' ? q.options : null, items: [] }; groups.push(group) }
        group.items.push(q)
      }
      function renderQuestion(q) {
        const kind = englishQuestionKind(q)
        const options = englishQuestionOptions(q)
        const firstAttempt = attempts.find((a) => a.docId === bank.id && a.questionId === q.id)
        const ans = answers[q.id] || { selected: [], text: '' }
        const canAutoGrade = (kind === 'single' || kind === 'multiple' || kind === 'judge') && (q.answerKeys || []).length > 0 && options.length > 0
        const isRevealed = Boolean(revealed[q.id] || firstAttempt)
        const dropdown = q.renderMode === 'dropdown' && canAutoGrade
        const toggle = (key) => setAnswers((old) => {
          const prev = old[q.id] || { selected: [], text: '' }
          const selected = kind === 'multiple' ? (prev.selected.includes(key) ? prev.selected.filter((x) => x !== key) : [...prev.selected, key]) : [key]
          return { ...old, [q.id]: { ...prev, selected } }
        })
        const label = q.section === '选词填空' ? `第 ${q.questionNo} 空` : q.section === '长篇阅读' ? `STATEMENT ${q.questionNo}` : q.section === '仔细阅读' ? `QUESTION ${q.questionNo}` : q.section === '写作' ? 'PART I · WRITING' : q.section === '翻译' ? 'PART IV · TRANSLATION' : `QUESTION ${q.questionNo || ''}`
        const status = firstAttempt ? h('span', { className: `dsa-chip${firstAttempt.correct ? ' accent' : ''}` }, firstAttempt.correct ? '已答对' : '已作答') : null
        return h('section', { key: q.id, className: `dsa-exam-item${firstAttempt || revealed[q.id] ? ' solved' : ''}` },
          h('div', { className: 'dsa-exam-item-head' }, h('b', {}, `${label}${q.section ? ` · ${q.section}` : ''}`), status),
          q.section !== '选词填空' ? h('div', { className: dropdown ? 'dsa-exam-question' : 'dsa-exam-open-prompt' }, h(Markdown, { text: q.question || '' })) : null,
          dropdown ? h('div', { className: 'dsa-exam-number-row' },
            h('label', { htmlFor: `eq-select-${q.id}` }, q.section === '选词填空' ? '选择单词' : '选择段落'),
            h('select', { id: `eq-select-${q.id}`, className: 'dsa-select', 'aria-label': `${q.section === '选词填空' ? `第 ${q.questionNo} 空` : `第 ${q.questionNo} 题`}答案`, value: (ans.selected || [])[0] || '', disabled: Boolean(firstAttempt) || busyId === q.id, onChange: (e) => toggle(e.target.value) },
              h('option', { value: '' }, q.section === '选词填空' ? '请选择 A–O 中的一个单词' : '请选择匹配段落'),
              options.map((opt) => h('option', { key: opt.key, value: opt.key }, `${opt.key}. ${opt.text}`))
            ),
            !firstAttempt ? h('button', { type: 'button', className: 'dsa-button primary small', disabled: Boolean(busyId) || !(ans.selected || []).length, onClick: () => record(q, englishChoiceCorrect(q, ans.selected), (ans.selected || []).join('、')) }, busyId === q.id ? '正在记录…' : '提交本题') : null
          ) : null,
          !dropdown && options.length ? h('div', { className: 'dsa-options', role: kind === 'multiple' ? 'group' : 'radiogroup' }, options.map((opt) => h('label', { key: opt.key, className: `dsa-option${(ans.selected || []).includes(opt.key) ? ' selected' : ''}` },
            h('input', { type: kind === 'multiple' ? 'checkbox' : 'radio', name: `eq-${bank.id}-${q.id}`, checked: (ans.selected || []).includes(opt.key), disabled: Boolean(firstAttempt) || busyId === q.id, onChange: () => toggle(opt.key) }),
            h('span', {}, h('b', { style: { marginRight: '7px', color: '#775392' } }, `${opt.key}.`), opt.text)
          ))) : null,
          kind === 'open' && !isRevealed ? h('textarea', { className: 'dsa-textarea dsa-question-input', style: { minHeight: '72px' }, placeholder: '先独立写出答案，再核对参考答案并自评…', value: ans.text || '', onChange: (e) => setAnswers((old) => ({ ...old, [q.id]: { ...(old[q.id] || { selected: [] }), text: e.target.value } })) }) : null,
          !firstAttempt && !dropdown ? h('div', { className: 'dsa-feedback' },
            canAutoGrade
              ? h('button', { type: 'button', className: 'dsa-button primary', disabled: Boolean(busyId) || !(ans.selected || []).length, onClick: () => record(q, englishChoiceCorrect(q, ans.selected), (ans.selected || []).join('、')) }, busyId === q.id ? '正在记录…' : '提交作答并查看解析')
              : (!isRevealed
                ? h('button', { type: 'button', className: 'dsa-button primary', disabled: Boolean(busyId), onClick: () => setRevealed((old) => ({ ...old, [q.id]: true })) }, '核对参考答案')
                : h(React.Fragment, {}, h('small', {}, '对照参考答案自评，并记录这次英语练习：'),
                  h('button', { type: 'button', className: 'dsa-button primary', disabled: Boolean(busyId), onClick: () => record(q, true, ans.text || '') }, '我答对了'),
                  h('button', { type: 'button', className: 'dsa-button quiet', disabled: Boolean(busyId), onClick: () => record(q, false, ans.text || '') }, '我答错了'))),
            firstAttempt ? null : h('small', {}, canAutoGrade ? '系统按题库答案自动判分；首次结果计入英语练习记录。' : '请如实自评；首次结果计入英语练习记录。')
          ) : null,
          firstAttempt ? h('div', { className: `dsa-alert ${firstAttempt.correct ? 'success' : 'error'}`, style: { marginTop: '10px' } }, firstAttempt.correct ? '已记录首次作答：答对。' : '已记录首次作答：答错。对照解析巩固这个专项。') : null,
          isRevealed ? h('div', { className: 'dsa-answer-reveal' },
            h('div', { className: 'dsa-answer-label' }, '参考答案 REFERENCE'),
            h(Markdown, { text: q.answer || '' }),
            q.explanation ? h('div', { className: 'dsa-why', style: { marginTop: '9px' } }, h('b', {}, '解析  '), h(Markdown, { text: q.explanation })) : null
          ) : null
        )
      }
      return h('div', { className: 'dsa-practice-grid' },
        h('aside', { className: 'dsa-card dsa-index' },
          h('div', { className: 'dsa-panel-head' }, h('span', { className: 'dsa-kicker' }, 'ENGLISH BANKS'), h('span', { className: 'dsa-count' }, `${banks.length} 个题库`)),
          h('div', { className: 'dsa-doc-list' }, banks.map((b) => h('button', { key: b.id, type: 'button', className: `dsa-doc-item${b.id === bank.id ? ' active' : ''}`, onClick: () => setBankId(b.id) }, h('div', { className: 'dsa-doc-title' }, b.title || b.name), h('div', { className: 'dsa-doc-meta' }, `${b.questions?.length || 0} 题`), h('div', { className: 'dsa-doc-file' }, b.name))))
        ),
        h('article', { className: 'dsa-point-detail dsa-card' },
          h('div', { className: 'dsa-kicker' }, 'ENGLISH PRACTICE / 英语题库专项练习'),
          h('h2', {}, bank.title || bank.name),
          h('div', { className: 'dsa-meta-line' }, h('span', { className: 'dsa-chip accent' }, `本地题库识别 · ${allQuestions.length} 题`), h('span', {}, `${examOptions.length} 套试卷`), h('span', {}, `已作答 ${doneCount}/${allQuestions.length}`)),
          h('p', { style: { color: 'var(--dsa-muted)', fontSize: '12.5px' } }, '已自动忽略听力题。练习按试卷和题型调出原文：选词填空保留全文与词库，匹配与仔细阅读先呈现原文再作答；参考答案和解析只在提交后出现，选择题由系统判分。首次作答记入英语练习，不混入四科知识点评分。'),
          examOptions.length ? h('div', { className: 'dsa-exam-toolbar' },
            h('label', {}, '试卷', h('select', { className: 'dsa-select', 'aria-label': '选择试卷', value: activeExam, onChange: (e) => { setExamKey(e.target.value); setSection('all') } }, examOptions.map((x) => h('option', { key: x.key, value: x.key }, x.label)))),
            h('div', { className: 'dsa-exam-toolbar-note' }, `当前试卷 ${examQuestions.length} 题 · 已答对 ${examQuestions.filter((q) => attempts.some((a) => a.docId === bank.id && a.questionId === q.id && a.correct)).length} 题`)
          ) : null,
          h('div', { className: 'dsa-practice-toolbar' },
            h('button', { type: 'button', className: `dsa-subject-chip${section === 'all' ? ' active' : ''}`, style: { '--chip': '#775392' }, onClick: () => setSection('all') }, `本卷全部 ${examQuestions.length}`),
            sections.map((name) => h('button', { key: name, type: 'button', className: `dsa-subject-chip${section === name ? ' active' : ''}`, style: { '--chip': '#775392' }, onClick: () => setSection(name) }, `${name} ${examQuestions.filter((q) => (q.section || '综合练习') === name).length}`))
          ),
          localError ? h('div', { className: 'dsa-alert error', role: 'alert' }, localError) : null,
          questions.length === 0 ? h('div', { className: 'dsa-note' }, '这个专项下暂无题目。') : groups.map((group) => h('div', { key: group.key, className: 'dsa-exam-group' },
            group.passage ? h('div', { className: 'dsa-exam-source' },
              h('div', { className: 'dsa-exam-source-head' }, h('b', {}, `READING TEXT / ${group.title || '原文'}`), h('small', {}, group.options?.length ? '原文完整呈现 · 词库仅表示可选单词，不标出答案' : '原文完整呈现 · 答案和解析在提交本题后出现')),
              h(EnglishPassage, { text: group.passage, options: group.options })
            ) : null,
            group.items.map(renderQuestion)
          ))
        )
      )
    }

    function CommandEditor({ draft, scope, onChange, onAdd, onRemove }) {
      const commands = draft.filter((c) => c.scope === scope)
      const isImport = scope === 'import'
      const update = (id, patch) => onChange(draft.map((c) => (c.id === id ? { ...c, ...patch } : c)))
      return h('section', { className: 'dsa-cmd-section' },
        h('div', { className: 'dsa-cmd-section-head' },
          h('h3', {}, isImport ? '导入提取预命令' : '资料问答预命令'),
          h('button', { type: 'button', className: 'dsa-button small', onClick: () => onAdd(scope) }, isImport ? '＋ 新增导入预设' : '＋ 新增问答预设')
        ),
        h('p', { className: 'dsa-cmd-section-note' }, isImport
          ? '每次导入文件时，会把你选中的这条命令作为先生效的预命令，并由 DSH 当前模型据此阅读全文、提取结构化结果。输出协议由插件自动附加。'
          : '每次提问时，这条命令先决定模型的回答方式，再由插件附上资料库证据与你的问题。'
        ),
        commands.length === 0 ? h('div', { className: 'dsa-alert info' }, '这个用途还没有预命令，至少保留一条才能使用对应功能。') : null,
        commands.map((command, index) => h('div', { key: command.id, className: 'dsa-card dsa-command' },
          h('div', { className: 'dsa-command-top' },
            h('span', { className: 'dsa-command-scope' }, `${isImport ? '导入' : '问答'} ${String(index + 1).padStart(2, '0')}`),
            h('input', { className: 'dsa-input dsa-command-title', value: command.title, placeholder: '预命令标题', 'aria-label': '预命令标题', onChange: (event) => update(command.id, { title: event.target.value }) }),
            command.builtin ? h('span', { className: 'dsa-chip' }, '内置') : null,
            h('button', { type: 'button', className: 'dsa-button quiet small', title: '删除这条预命令', onClick: () => onRemove(command.id) }, '删除')
          ),
          h('div', { className: 'dsa-command-fields' },
            h('label', { className: 'dsa-field' }, h('span', {}, '说明（仅用于本页显示）'),
              h('input', { className: 'dsa-input', value: command.description || '', placeholder: '这条命令适合什么场景？', onChange: (event) => update(command.id, { description: event.target.value }) })
            ),
            h('label', { className: 'dsa-field' }, h('span', {}, isImport ? '提示词 · 导入时交给模型的任务指令' : '提示词 · 问答时交给模型的回答指令'),
              h('textarea', { className: 'dsa-textarea', value: command.prompt, rows: 7, placeholder: '写下你希望模型遵循的角色、步骤与输出风格…', onChange: (event) => update(command.id, { prompt: event.target.value }) })
            )
          )
        ))
      )
    }

    const RATING_OPTIONS = [
      [1, '入门'], [2, '基础'], [3, '熟练'], [4, '精通'],
    ]

    const MASTERY_SOURCE_LABEL = {
      practice: '实际练习作答',
      self: '维度自评',
      records: '学习记录',
      'self+records': '记录与自评综合',
      none: '尚无掌握证据',
    }

    function AbilityTab({ assessment, onAssessment, onPractice }) {
      const subjects = assessment?.subjects || []
      const [activeId, setActiveId] = useState('')
      const [targetBusy, setTargetBusy] = useState('')
      const [targetNotice, setTargetNotice] = useState(null)
      const [ratings, setRatings] = useState({})
      const [dirty, setDirty] = useState(false)
      const [saveBusy, setSaveBusy] = useState(false)
      const [rateNotice, setRateNotice] = useState(null)
      const active = subjects.find((item) => item.id === activeId) || subjects[0]

      useEffect(() => {
        if (subjects.length && !subjects.some((item) => item.id === activeId)) setActiveId(subjects[0].id)
      }, [assessment, activeId])

      useEffect(() => {
        if (!active) return
        setRatings(Object.fromEntries(active.dimensions.map((dim) => [dim.id, dim.selfRating ?? null])))
        setDirty(false)
        setTargetNotice(null)
        setRateNotice(null)
      }, [activeId])

      if (!assessment || !subjects.length || !active) {
        return h('div', { className: 'dsa-card dsa-empty' },
          h('div', { className: 'dsa-empty-mark' }, '§'),
          h('h3', {}, '能力报告尚未就绪'),
          h('p', {}, '评估基于资料库的知识覆盖与本机学习证据。导入资料或稍后刷新即可生成四科目标就绪度画像。')
        )
      }

      const overall = assessment.overall || {}
      const activeRatings = active.selfRatings || {}

      async function chooseLevel(levelId) {
        if (!active || targetBusy || levelId === active.levelId) return
        const level = active.levels.find((item) => item.id === levelId)
        setTargetBusy(levelId)
        setTargetNotice(null)
        try {
          const res = await api('POST', '/ability/targets', { subject: active.id, levelId })
          if (res.assessment) onAssessment(res.assessment)
          setTargetNotice({ kind: 'success', text: `已将「${active.name}」的目标档位切换为 ${level?.tag || ''} ${level?.name || levelId}，评分为该目标重新计算。` })
        } catch (err) {
          setTargetNotice({ kind: 'error', text: err.message })
        } finally {
          setTargetBusy('')
        }
      }

      function chooseRating(dimId, value) {
        if (saveBusy) return
        const next = { ...ratings, [dimId]: value }
        setRatings(next)
        const matchesSaved = active.dimensions.every((dim) => (next[dim.id] ?? null) === (dim.selfRating ?? null))
        setDirty(!matchesSaved)
        setRateNotice(null)
      }

      function resetRatings() {
        if (saveBusy) return
        setRatings(Object.fromEntries(active.dimensions.map((dim) => [dim.id, dim.selfRating ?? null])))
        setDirty(false)
        setRateNotice(null)
      }

      async function saveRatings() {
        if (!active || saveBusy || !dirty) return
        const payload = {}
        for (const dim of active.dimensions) {
          const value = Number(ratings[dim.id])
          if (Number.isInteger(value) && value >= 1 && value <= 4) payload[dim.id] = value
        }
        if (!Object.keys(payload).length) {
          setRateNotice({ kind: 'error', text: '请至少为一个维度选择 1–4 级自评，再保存。未选择的维度保持为未自评。' })
          return
        }
        setSaveBusy(true)
        setRateNotice(null)
        try {
          const res = await api('POST', '/ability/ratings', { subject: active.id, ratings: payload })
          if (res.assessment) onAssessment(res.assessment)
          const updated = res.assessment?.subjects?.find((item) => item.id === active.id)
          if (updated) setRatings(Object.fromEntries(updated.dimensions.map((dim) => [dim.id, dim.selfRating ?? null])))
          setDirty(false)
          setRateNotice({ kind: 'success', text: '自评已保存，仅作为学习反思记录；能力得分只按真实练习作答计算。' })
        } catch (err) {
          setRateNotice({ kind: 'error', text: err.message })
        } finally {
          setSaveBusy(false)
        }
      }

      function renderSubjectCard(subject) {
        const isActive = subject.id === active.id
        const score = Math.max(0, Math.min(100, Number(subject.score) || 0))
        const gradeKey = subject.grade?.key || 'empty'
        return h('button', {
          key: subject.id,
          type: 'button',
          className: `dsa-ability-subject${isActive ? ' active' : ''}`,
          style: { '--subject': subject.color, '--soft': subject.soft },
          'aria-pressed': isActive,
          onClick: () => { if (!isActive) { setActiveId(subject.id); setTargetBusy(''); setSaveBusy(false) } },
        },
          h('div', { className: 'dsa-subject-head' },
            h('span', { className: 'dsa-subject-glyph', 'aria-hidden': 'true' }, subject.glyph),
            h('div', { style: { minWidth: 0, flex: 1 } },
              h('div', { className: 'dsa-subject-label' }, subject.name),
              h('span', { className: 'dsa-subject-latin' }, subject.latin)
            )
          ),
          h('div', { className: 'dsa-subject-scoreline' },
            h('strong', {}, Math.round(score), h('small', {}, '/ 100')),
            h('span', { className: `dsa-grade ${gradeKey}` }, subject.grade?.label || '等待学习证据')
          ),
          h('div', { className: 'dsa-subject-target' }, `${subject.levelTag} · ${subject.levelName}`, h('br'), `通过线 ${subject.passScore} 分`),
          h('div', { className: 'dsa-score-track', 'aria-hidden': 'true' },
            h('div', { className: 'dsa-score-fill', style: { width: `${score}%` } }),
            h('i', { className: 'dsa-score-pass', style: { left: `${subject.passScore}%` }, title: `目标通过线 ${subject.passScore}` })
          ),
          h('div', { className: 'dsa-subject-foot' },
            h('span', { title: '只有实际练习作答才计入能力分；资料数量不赋分' }, h('b', {}, subject.attemptCount || 0), ' 次练习 · 答对 ', h('b', {}, subject.correctCount || 0), ' 次 · 正确率 ', h('b', {}, `${subject.accuracy || 0}%`)),
            h('span', {}, subject.attemptCount > 0 && !subject.evidenceSufficient ? `证据尚少 · 覆盖 ${subject.evidencePointCount || 0}/${subject.breadthTarget} 个知识点` : (subject.gapToPass > 0 ? `距通过线 ${subject.gapToPass} 分` : '已达线'))
          )
        )
      }

      return h('div', {},
        h('section', { className: 'dsa-card dsa-ability-banner' },
          h('div', {},
            h('div', { className: 'dsa-kicker' }, 'ABILITY ATLAS / TARGET READINESS'),
            h('h2', {}, '能力评估 · 按目标校准的四科画像'),
            h('p', {}, assessment.disclaimer || '只按实际练习作答评分；上传资料与自评不计入分数。'),
            h('p', { style: { marginTop: '5px' } }, '数学、物理、英语与人工智能各设四个目标档位。这里是偏保守的“目标就绪度”：题量少时按 95% 置信下界计分，答对题目集中的少量基础题不会直接推高整体能力；还需跨足够多的知识点留下首次作答证据。上传只建立“可学地图”，不赋分。')
          ),
          h('div', { className: 'dsa-ability-total' },
            h('strong', {}, Math.round(Number(overall.averageScore) || 0)),
            h('span', {}, 'AVERAGE / 100'),
            h('small', {}, `${overall.evidenceSubjectCount ?? 0} / 4 科已有练习证据`),
            h('small', {}, `${overall.attemptCount ?? 0} 次作答 · 答对 ${overall.correctCount ?? 0} 次 · ${overall.achievedCount ?? 0} 科达标`)
          )
        ),
        h('div', { className: 'dsa-section-heading' },
          h('div', {}, h('h3', {}, '四科目标就绪度'), h('p', {}, '选择学科卡片，查看该科的目标档位、四维得分与证据。')),
          h('span', { className: 'dsa-kicker' }, `RUBRIC ${assessment.rubricVersion || ''} · ${assessment.scale || 'practice-evidence'}`)
        ),
        h('div', { className: 'dsa-ability-grid', role: 'group', 'aria-label': '四科能力概览' }, subjects.map(renderSubjectCard)),
        h('section', { className: 'dsa-ability-subhead', style: { '--subject': active.color, '--soft': active.soft } },
          h('div', {},
            h('div', { className: 'dsa-kicker' }, `${active.levelTag} / TARGET PROFILE · ${active.latin}`),
            h('h3', {}, `${active.glyph}  ${active.name} · ${active.levelName}`),
            h('p', {}, active.levelSummary || '')
          ),
          h('div', { className: 'dsa-ability-stat', style: { '--subject': active.color, '--soft': active.soft } },
            h('div', {}, h('b', {}, Math.round(Number(active.score) || 0)), ' / 100'),
            h('div', {}, `当前目标通过线 ${active.passScore} 分`),
            (active.attemptCount || 0) > 0 ? h('div', { style: { fontSize: '11px', opacity: 0.86 } }, `原始加权正确率折算 ${active.rawScore} 分 → 95% 保守下界 ${active.lowerBoundScore} 分 × 知识面覆盖 ${active.breadthFactor}% = ${active.score} 分`) : null,
            h('div', {}, (active.attemptCount || 0) === 0 ? '尚无练习证据 · 已作答 0 次' : (!active.evidenceSufficient ? `证据尚少：已作答 ${active.attemptCount} 次（答对 ${active.correctCount}），只覆盖 ${active.evidencePointCount}/${active.breadthTarget} 个知识点，暂不判定达标` : (active.gapToPass > 0 ? `差 ${active.gapToPass} 分达到当前档位 · 已作答 ${active.attemptCount} 次（答对 ${active.correctCount}）` : `已达到当前档位 · 已作答 ${active.attemptCount} 次（答对 ${active.correctCount}）`))),
            h('button', { type: 'button', className: 'dsa-button primary small', style: { marginTop: '9px' }, onClick: () => onPractice && onPractice(active.id) }, '去做该科专属练习 →')
          )
        ),
        h('section', { className: 'dsa-card dsa-level-card', style: { '--subject': active.color, '--soft': active.soft } },
          h('div', { className: 'dsa-section-heading' },
            h('div', {}, h('h3', {}, '01 / 设定个人目标档位'), h('p', {}, `每科四个层级。当前「${active.name}」使用 ${active.levelName} 的维度权重、诊断词簇与通过线；同一份练习在这样的目标口径下评分，切换档位不修改资料或作答。`)),
            h('span', { className: 'dsa-kicker' }, 'EXPECTED LEVEL')
          ),
          h('div', { className: 'dsa-level-grid', role: 'group', 'aria-label': '选择目标档位' }, active.levels.map((level) => {
            const selected = level.id === active.levelId
            return h('button', {
              key: level.id,
              type: 'button',
              className: `dsa-level-option${selected ? ' active' : ''}`,
              style: { '--level': active.color, '--soft': active.soft },
              'aria-pressed': selected,
              disabled: Boolean(targetBusy) || saveBusy,
              onClick: () => chooseLevel(level.id),
            },
              h('div', { className: 'dsa-level-top' },
                h('span', { className: 'dsa-level-tag' }, level.tag),
                selected ? h('span', { className: 'dsa-level-current' }, '● 当前目标') : null
              ),
              h('div', { className: 'dsa-level-name' }, level.name),
              h('div', { className: 'dsa-level-desc' }, level.summary),
              h('div', { className: 'dsa-level-pass' }, targetBusy === level.id ? '正在切换…' : selected ? `通过线 ${level.passScore} / 100 · 当前 ${Math.round(active.score)} 分` : `通过线 ${level.passScore} / 100 · 点击设为目标`)
            )
          })),
          targetNotice ? h('div', { className: targetNotice.kind === 'error' ? 'dsa-extract-warn' : 'dsa-import-meta', role: targetNotice.kind === 'error' ? 'alert' : 'status', style: { marginTop: '10px', marginBottom: 0 } }, targetNotice.text) : null
        ),
        h('div', { className: 'dsa-section-heading' },
          h('div', {}, h('h3', {}, '02 / 四维保守得分与练习证据'), h('p', {}, `评分公式：每道题只计入主要评估的一个维度；维度得分 = 100 × 首次作答正确率的 Wilson 95% 置信下界（不是直接用正确率）。再按目标权重合成，并乘以知识面因子 min(1, √(已答知识点数 ÷ ${active.breadthTarget}))；无作答记 0 分。达到当前档位还须至少作答 ${active.breadthTarget} 次并覆盖 ${active.breadthTarget} 个不同知识点。资料、上传数量与自评不直接得分。`)),
          h('span', { className: 'dsa-kicker' }, `${active.attemptCount || 0} 次作答 · 答对 ${active.correctCount || 0} 次 · ${active.pointCount} 个可学知识点`)
        ),
        h('div', { className: 'dsa-dim-grid' }, active.dimensions.map((dim) => {
          const score = Math.max(0, Math.min(100, Number(dim.score) || 0))
          const masteryPct = Math.round(Math.max(0, Math.min(100, Number(dim.mastery) || 0)))
          const hitClusters = new Set(dim.matchedClusters || [])
          const sourceLabel = MASTERY_SOURCE_LABEL[dim.masterySource] || '实际练习作答'
          return h('div', { key: dim.id, className: 'dsa-card dsa-dim-card', style: { '--subject': active.color, '--soft': active.soft } },
            h('div', { className: 'dsa-dim-head' },
              h('strong', {}, dim.name),
              h('span', { className: 'dsa-dim-score' }, Math.round(score), h('small', {}, '/ 100'))
            ),
            h('div', { className: 'dsa-score-track', 'aria-hidden': 'true' }, h('div', { className: 'dsa-score-fill', style: { width: `${score}%` } })),
            h('div', { className: 'dsa-dim-meta' }, `权重 ${Math.round((Number(dim.weight) || 0) * 100)}% · 练习 ${dim.attempts || 0} 次 · 答对 ${dim.correct || 0} 次`),
            h('div', { className: 'dsa-dim-meta' }, `首次正确率 ${masteryPct}%（${(dim.attempts || 0) > 0 ? sourceLabel : '尚无作答'}）· 保守得分 ${Math.round(score)} 分`, (dim.attempts || 0) > 0 ? ` · 已覆盖该维度 ${dim.evidencePointCount || 0} 个知识点` : ' · 请到「专属练习」作答'),
            h('div', { className: 'dsa-cluster-list' }, (dim.clusters || []).map((cluster) => h('span', { key: cluster, className: `dsa-cluster${hitClusters.has(cluster) ? ' hit' : ''}`, title: hitClusters.has(cluster) ? '当前资料命中此能力词簇' : '当前资料尚未命中的目标词簇' }, cluster)))
          )
        })),
        h('section', { className: 'dsa-card dsa-rating-card', style: { '--subject': active.color, '--soft': active.soft } },
          h('div', { className: 'dsa-section-heading', style: { marginTop: 0 } },
            h('div', {}, h('h3', {}, '03 / 学习反思 · 维度自评（不计分）'), h('p', {}, '可以按 1 入门 → 4 精通记录自己的感受，但它不计入能力分；只有「专属练习」中的真实作答才进入评分。')),
            h('span', { className: 'dsa-kicker' }, 'SELF EVIDENCE · 1—4')
          ),
          active.dimensions.map((dim) => {
            const current = Number(ratings[dim.id]) || 0
            return h('div', { key: dim.id, className: 'dsa-rate-row' },
              h('div', { className: 'dsa-rate-name' },
                h('b', {}, dim.name),
                h('small', {}, `已保存自评：${activeRatings[dim.id] ? `${activeRatings[dim.id]} 级` : '未填写'}${current ? ` · 本次选择 ${current} 级` : ''}`)
              ),
              h('div', { className: 'dsa-rate-scale', role: 'group', 'aria-label': `${dim.name}自评等级` }, RATING_OPTIONS.map(([value, label]) => h('button', {
                key: value,
                type: 'button',
                className: `dsa-rate-btn${current === value ? ' active' : ''}`,
                'aria-pressed': current === value,
                disabled: saveBusy || Boolean(targetBusy),
                onClick: () => chooseRating(dim.id, value),
              }, h('span', {}, String(value)), label)))
            )
          }),
          h('div', { className: 'dsa-rate-actions' },
            h('div', { className: 'dsa-rate-hint' }, dirty ? '有尚未保存的自评修改；它只作复习反思，不会影响能力分。' : '自评只保存在本机，可随时调整；它不计分，也不能替代实际作答。'),
            h('div', { style: { display: 'flex', gap: '7px', flexWrap: 'wrap' } },
              h('button', { type: 'button', className: 'dsa-button quiet small', disabled: !dirty || saveBusy, onClick: resetRatings }, '恢复已保存'),
              h('button', { type: 'button', className: 'dsa-button primary', disabled: !dirty || saveBusy, onClick: saveRatings },
                saveBusy ? h(React.Fragment, {}, h(Spinner), '正在保存…') : '保存自评')
            )
          ),
          rateNotice ? h('div', { className: rateNotice.kind === 'error' ? 'dsa-extract-warn' : 'dsa-import-meta', role: rateNotice.kind === 'error' ? 'alert' : 'status', style: { marginTop: '9px', marginBottom: 0 } }, rateNotice.text) : null
        ),
        h('div', { className: 'dsa-ability-footnote' },
          '口径说明：资料覆盖只用于展示可学范围与知识点定位；能力分只来自你在「专属练习」中对各题首次作答的对错。维度分是 95% 置信下界而非原始正确率，总分还要按知识点覆盖面折减；题量或覆盖面不足时标记“证据尚少”，不会判定达标。自评不计分。报告是保守的练习驱动目标就绪度画像，不是任何考试的官方分数，也不构成心理测量结论。'
        )
      )
    }


    function KnowledgePracticeTab({ documents, attempts, focusKey, onAttempt, onLocate }) {
      const entries = useMemo(() => documents.flatMap((doc) => (doc.points || []).map((point) => ({
        key: `${doc.id}::${point.id}`, doc, point,
        questions: (doc.questions || []).filter((q) => q.pointId === point.id || q.point === point.name),
      }))), [documents])
      const [picked, setPicked] = useState('')
      const [choices, setChoices] = useState({})
      const [responses, setResponses] = useState({})
      const [revealed, setRevealed] = useState({})
      const [busyId, setBusyId] = useState('')
      const [localError, setLocalError] = useState('')
      useEffect(() => { if (focusKey) setPicked(focusKey) }, [focusKey])
      useEffect(() => {
        if (entries.length && !entries.some((item) => item.key === picked)) setPicked(entries[0].key)
      }, [entries, picked])
      const active = entries.find((item) => item.key === picked) || entries[0]
      if (!active) {
        return h('div', { className: 'dsa-card dsa-empty' },
          h('div', { className: 'dsa-empty-mark' }, '✎'),
          h('h3', {}, '导入资料后，这里会生成专属练习'),
          h('p', {}, '每个知识点会绑定原书课后习题或专属自编练习；只有实际作答才会进入能力评估。'))
      }
      const { doc, point, questions } = active
      const anchors = point.sourceAnchors?.pages || []
      async function record(question, correct, response) {
        if (busyId) return
        setBusyId(question.id); setLocalError('')
        try { await onAttempt(doc.id, question.id, correct, response); setRevealed((old) => ({ ...old, [question.id]: true })) }
        catch (err) { setLocalError(err.message) }
        finally { setBusyId('') }
      }
      return h('div', {},
        h('section', { className: 'dsa-card dsa-ability-banner' },
          h('div', {},
            h('div', { className: 'dsa-kicker' }, 'DELIBERATE PRACTICE / SOURCE-LINKED EXERCISES'),
            h('h2', {}, '专属练习 · 每个知识点都有自己的题'),
            h('p', {}, '先独立作答，再核对推导与解析。评估只累计这里的真实作答：答对和答错都算证据，上传资料不会直接得分。原书习题会标注来源；没有原书习题的知识点由模型或系统生成专属练习。')
          ),
          h('div', { className: 'dsa-ability-total' },
            h('strong', {}, attempts.length),
            h('span', {}, 'ATTEMPTS RECORDED'),
            h('small', {}, '已记录作答总数')
          )
        ),
        localError ? h('div', { className: 'dsa-alert error', role: 'alert' }, localError) : null,
        h('div', { className: 'dsa-practice-grid' },
          h('aside', { className: 'dsa-card dsa-index' },
            h('div', { className: 'dsa-panel-head' }, h('span', { className: 'dsa-kicker' }, 'KNOWLEDGE INDEX'), h('span', { className: 'dsa-count' }, `${entries.length} 个知识点`)),
            h('div', { className: 'dsa-point-list' }, entries.map((item) => {
              const count = item.questions.length
              const done = item.questions.filter((q) => attempts.some((a) => a.questionId === q.id)).length
              return h('button', { key: item.key, type: 'button', className: `dsa-point-item${item.key === active.key ? ' active' : ''}`, onClick: () => { setPicked(item.key); setLocalError('') } },
                h('b', {}, item.point.name),
                h('small', {}, `${item.doc.title || item.doc.name} · ${done}/${count} 题已作答`)
              )
            }))
          ),
          h('article', { className: 'dsa-card dsa-point-detail' },
            h('div', { className: 'dsa-kicker' }, `${point.branch || point.chapter || '知识点'} / ${point.unitId || 'SOURCE NOTE'}`),
            h('h2', {}, point.name),
            point.definition ? h(Markdown, { text: point.definition }) : null,
            h('div', { className: 'dsa-practice-actions' },
              h('button', { type: 'button', className: 'dsa-button primary', onClick: () => onLocate({ docId: doc.id, pointId: point.id, name: point.name }) }, '⌕ 定位原书出处'),
              h('button', { type: 'button', className: 'dsa-button quiet', onClick: () => onLocate({ docId: doc.id, pointId: point.id, name: point.name }) }, `原书 ${anchors.length} 处定位`)
            ),
            anchors.length ? h('div', { className: 'dsa-source-box' },
              anchors.slice(0, 2).map((a, i) => h('div', { key: i, style: { marginBottom: i === 0 && anchors.length > 1 ? '8px' : 0 } },
                h('div', { className: 'dsa-source-page' }, a.page ? `SOURCE PAGE ${a.page} · 原书第 ${a.page} 页` : 'SOURCE EXCERPT · 原文片段'),
                h('blockquote', {}, a.excerpt || ''),
                a.matchedTerms?.length ? h('div', { className: 'dsa-tags', style: { marginTop: '5px' } }, a.matchedTerms.slice(0, 5).map((term) => h('span', { key: term, className: 'dsa-tag' }, term))) : null
              ))
            ) : h('div', { className: 'dsa-note' }, point.sourceAnchors?.note || '暂未定位到原文页码；可在资料笔记中查看全文。'),
            h('div', { className: 'dsa-section-heading', style: { marginTop: '22px' } },
              h('div', {}, h('h3', {}, '专属练习'), h('p', {}, '第一次提交会作为该题的学习证据；之后仍可重做，但不会重复加分。')),
              h('span', { className: 'dsa-kicker' }, `${questions.length} QUESTIONS`)
            ),
            questions.map((q, qi) => {
              const options = Array.isArray(q.options) ? q.options : []
              const firstAttempt = [...attempts].reverse().find((a) => a.docId === doc.id && a.questionId === q.id)
              const isRevealed = Boolean(revealed[q.id] || firstAttempt)
              const choice = choices[q.id]
              return h('section', { key: q.id, className: 'dsa-practice-problem' },
                h('h4', {}, `QUESTION ${String(qi + 1).padStart(2, '0')} · ${q.type || '简答'} · ${q.sourceKind === 'textbook-exercise' ? '原书习题' : (q.generated ? '专属生成' : '专属练习')}`),
                h('div', { className: 'dsa-practice-question' }, h(Markdown, { text: q.question || '' })),
                options.length ? h('div', { className: 'dsa-options', role: 'radiogroup' }, options.map((opt, oi) => h('label', { key: oi, className: `dsa-option${Number(choice) === oi ? ' selected' : ''}` },
                  h('input', { type: 'radio', name: `q-${doc.id}-${q.id}`, checked: Number(choice) === oi, disabled: Boolean(firstAttempt) || busyId === q.id, onChange: () => setChoices((old) => ({ ...old, [q.id]: oi })) }),
                  h('span', {}, h(Markdown, { text: opt }))
                ))) : null,
                !options.length && !isRevealed ? h('textarea', { className: 'dsa-textarea dsa-question-input', style: { minHeight: '68px' }, placeholder: '先在这里写下自己的答案或推导思路，再核对参考答案…', value: responses[q.id] || '', onChange: (e) => setResponses((old) => ({ ...old, [q.id]: e.target.value })) }) : null,
                !firstAttempt ? h('div', { className: 'dsa-feedback' },
                  options.length
                    ? h('button', { type: 'button', className: 'dsa-button primary', disabled: busyId === q.id || choice === undefined || choice === null, onClick: () => record(q, Number(choice) === Number(q.correctOption), options[Number(choice)] || '') }, busyId === q.id ? '正在记录…' : '提交作答并查看解析')
                    : (!isRevealed
                      ? h('button', { type: 'button', className: 'dsa-button primary', disabled: busyId === q.id, onClick: () => setRevealed((old) => ({ ...old, [q.id]: true })) }, '核对参考答案')
                      : h(React.Fragment, {}, h('small', {}, '对照参考答案与推导自评，提交后记录为学习证据：'),
                        h('button', { type: 'button', className: 'dsa-button primary', disabled: busyId === q.id, onClick: () => record(q, true, responses[q.id] || '') }, '我答对了'),
                        h('button', { type: 'button', className: 'dsa-button quiet', disabled: busyId === q.id, onClick: () => record(q, false, responses[q.id] || '') }, '我答错了'))),
                  firstAttempt ? null : h('small', {}, options.length ? '单选题自动判分，作答后不可修改首次结果。' : '请如实自评。')
                ) : h('div', { className: `dsa-alert ${firstAttempt.correct ? 'success' : 'error'}`, style: { marginTop: '10px' } },
                  firstAttempt.correct ? '已记录首次作答：答对。这为对应能力维度提供了练习证据。' : '已记录首次作答：答错。解析可帮助你定位薄弱点，能力分只按这份真实证据计算。'),
                isRevealed ? h('div', { className: 'dsa-answer-reveal' },
                  h('div', { className: 'dsa-answer-label' }, '参考答案 REFERENCE'),
                  h(Markdown, { text: q.answer || '' }),
                  q.explanation ? h('div', { className: 'dsa-why', style: { marginTop: '9px' } }, h('b', {}, '解析  '), h(Markdown, { text: q.explanation })) : null,
                  (q.sourcePage || q.sourceQuote || q.sourceKind === 'textbook-exercise') ? h('div', { className: 'dsa-source-box' },
                    h('div', { className: 'dsa-source-page' }, q.sourcePage ? `ORIGINAL EXERCISE · 原书第 ${q.sourcePage} 页` : 'ORIGINAL EXERCISE · 原书习题'),
                    q.sourceQuote ? h('blockquote', {}, `“${q.sourceQuote}”`) : h('div', { className: 'dsa-ask-hint' }, '本题依据所选资料的知识点生成；原书摘录未随提取结果保留。')
                  ) : null
                ) : null
              )
            })
          )
        )
      )
    }

    function PracticeTab({ documents, attempts, focusKey, onAttempt, onLocate, subject = '', onSubjectChange, english, englishAttempts = [], onEnglishAttempt, onDailyGenerate, onDailyCheck }) {
      const qbanks = documents.filter((d) => documentSubject(d) === 'english' && d.materialType === 'qbank')
      const wordbooks = documents.filter((d) => documentSubject(d) === 'english' && d.materialType === 'wordbook')
      const [englishView, setEnglishView] = useState(() => (qbanks.length || !wordbooks.length ? 'qbank' : 'daily'))
      if (!subject) {
        return h('div', {},
          h('section', { className: 'dsa-card dsa-ability-banner' },
            h('div', {},
              h('div', { className: 'dsa-kicker' }, 'CHOOSE A SUBJECT FIRST / 先选学科，再练习'),
              h('h2', {}, '今天要练哪一科？'),
              h('p', {}, '每个学科的内容组织方式不同：数学、物理和人工智能按知识点练习；英语按导入题库的专项练习，或从单词书生成每日背诵检测。')
            )
          ),
          h('div', { className: 'dsa-subject-home' }, SUBJECT_META.map((meta) => {
            const docs = documents.filter((d) => documentSubject(d) === meta.id)
            const points = docs.reduce((n, d) => n + (d.points?.length || 0), 0)
            const questions = docs.reduce((n, d) => n + (d.questions?.length || 0), 0)
            const words = docs.reduce((n, d) => n + (d.words?.length || 0), 0)
            const stat = meta.id === 'english' ? words : points
            return h('button', { key: meta.id, type: 'button', className: 'dsa-subject-card', style: { '--subject': meta.color, '--soft': meta.soft }, onClick: () => onSubjectChange(meta.id) },
              h('span', { className: 'dsa-subject-mark' }, subjectGlyphSvg(meta.id, 23)),
              h('div', {},
                h('div', { className: 'dsa-kicker' }, meta.latin),
                h('h3', {}, meta.name),
                h('p', {}, meta.id === 'english'
                  ? `题库专项（${docs.filter((d) => d.materialType === 'qbank').reduce((n, d) => n + (d.questions?.length || 0), 0)} 题）· 单词书（${words} 词）· 每日检测`
                  : `${meta.note}${docs.length ? ` 当前 ${points} 个知识点。` : ' 还没有该学科资料。'}`)
              ),
              h('span', { className: 'dsa-subject-card-count' }, h('b', {}, stat), h('small', {}, meta.id === 'english' ? '个单词' : '个知识点'))
            )
          }))
        )
      }
      const meta = subjectInfo(subject)
      if (subject === 'english') {
        const attemptsCount = englishAttempts.length + (english?.sessions?.[0] ? Object.keys(english.sessions[0].checks || {}).length : 0)
        return h('div', {},
          h('div', { className: 'dsa-subject-bar' },
            h('div', { className: 'dsa-subject-filter' },
              h('span', { className: 'dsa-chip accent', style: { borderColor: '#775392', color: '#5c3977' } }, 'Aa 英语'),
              h('button', { type: 'button', className: `dsa-subject-chip${englishView === 'qbank' ? ' active' : ''}`, style: { '--chip': '#775392' }, onClick: () => setEnglishView('qbank') }, '题库专项练习 ', h('b', {}, qbanks.reduce((n, d) => n + (d.questions?.length || 0), 0))),
              h('button', { type: 'button', className: `dsa-subject-chip${englishView === 'daily' ? ' active' : ''}`, style: { '--chip': '#775392' }, onClick: () => setEnglishView('daily') }, '每日单词检测 ', h('b', {}, english?.sessions?.[0]?.count || 0))
            ),
            h('div', { className: 'dsa-subject-filter' },
              h('span', { className: 'dsa-kicker' }, `英语练习记录 ${attemptsCount}`),
              h('button', { type: 'button', className: 'dsa-button small', onClick: () => onSubjectChange('') }, '← 切换学科')
            )
          ),
          englishView === 'daily'
            ? h('div', { className: 'dsa-card dsa-english-section' },
                h('div', { className: 'dsa-kicker' }, 'DAILY CHECK / 每日单词检测'),
                h('h2', {}, '从单词书抽一组，今天检测一下'),
                h('p', {}, '可自己设置生成词量；随机模式优先安排待复习词，顺序模式按词书原顺序推进。单词书里的音标、词性、释义和例句会保留在背诵卡片里。'),
                h(EnglishDailyPanel, { documents: wordbooks, english, onGenerate: onDailyGenerate, onCheck: onDailyCheck })
              )
            : h(EnglishBankPanel, { documents: qbanks, attempts: englishAttempts, onAttempt: onEnglishAttempt })
        )
      }
      const scopedDocs = documents.filter((doc) => (doc.points?.length || 0) > 0 && documentSubject(doc) === subject)
      const ids = new Set(scopedDocs.map((doc) => doc.id))
      const scopedAttempts = attempts.filter((a) => ids.has(a.docId))
      const back = h('div', { className: 'dsa-subject-bar' },
        h('div', { className: 'dsa-subject-filter' },
          h('span', { className: 'dsa-chip accent', style: { borderColor: meta.color, color: meta.color } }, `${meta.glyph} ${meta.name}`),
          h('span', { className: 'dsa-kicker' }, `${scopedDocs.length} 份资料 · ${scopedDocs.reduce((n, d) => n + (d.points?.length || 0), 0)} 个知识点 · ${scopedAttempts.length} 次作答`)
        ),
        h('button', { type: 'button', className: 'dsa-button small', onClick: () => onSubjectChange('') }, '← 切换学科')
      )
      if (!scopedDocs.length) {
        return h('div', {}, back, h('div', { className: 'dsa-card dsa-empty' },
          h('div', { className: 'dsa-empty-mark' }, meta.glyph),
          h('h3', {}, `${meta.name}还没有可练习的知识点`),
          h('p', {}, '请先回到「资料库」，选择这份学科或导入对应资料；上传资料只建立知识结构，真实作答后才会计入能力评估。')
        ))
      }
      return h('div', {}, back, h(KnowledgePracticeTab, { documents: scopedDocs, attempts: scopedAttempts, focusKey, onAttempt, onLocate }))
    }

    function QuickLocator({ documents, initial, onClose, onOpenDoc, onPractice }) {
      const all = useMemo(() => documents.flatMap((doc) => (doc.points || []).map((point) => ({ key: `${doc.id}::${point.id}`, doc, point }))), [documents])
      const [query, setQuery] = useState(initial?.query || '')
      const [picked, setPicked] = useState(initial?.key || all[0]?.key || '')
      useEffect(() => { if (initial?.key) setPicked(initial.key); if (initial?.query !== undefined) setQuery(initial.query) }, [initial])
      const q = query.trim().toLowerCase()
      const results = all.filter((item) => !q || [item.point.name, item.point.branch, item.point.definition, item.point.tags?.join(' '), item.doc.title, item.doc.name, item.point.unitId].join(' ').toLowerCase().includes(q)).slice(0, 30)
      const active = all.find((item) => item.key === picked) || results[0] || all[0]
      const anchors = active?.point.sourceAnchors?.pages || []
      return h('div', { className: 'dsa-locator-backdrop', role: 'presentation', onMouseDown: (e) => { if (e.target === e.currentTarget) onClose() } },
        h('section', { className: 'dsa-locator', role: 'dialog', 'aria-modal': 'true', 'aria-label': '快捷定位知识点与原书出处' },
          h('div', { className: 'dsa-locator-head' },
            h('div', {}, h('div', { className: 'dsa-kicker' }, 'QUICK LOCATOR · ⌘/Ctrl + K'), h('h3', {}, '快速定位知识点与原书出处')),
            h('button', { type: 'button', className: 'dsa-button quiet small', onClick: onClose }, '关闭 Esc')
          ),
          h('div', { className: 'dsa-locator-search' },
            h('span', { className: 'dsa-kicker' }, 'SEARCH'),
            h('input', { autoFocus: true, value: query, onChange: (e) => setQuery(e.target.value), onKeyDown: (e) => { if (e.key === 'Escape') onClose(); if (e.key === 'Enter' && results[0]) setPicked(results[0].key) }, placeholder: all.length ? '输入概念、公式名、章节或资料名，例如：级数、导数、矩阵…' : '资料库为空；请先导入资料' })
          ),
          h('div', { className: 'dsa-locator-results' },
            h('div', { className: 'dsa-locator-list' }, results.length ? results.map((item) => h('button', { key: item.key, type: 'button', className: `dsa-locator-item${active && item.key === active.key ? ' active' : ''}`, onClick: () => setPicked(item.key) },
              h('b', {}, item.point.name),
              h('small', {}, `${item.doc.title || item.doc.name} · ${item.point.branch || item.point.chapter || '未分类'} · ${(item.point.sourceAnchors?.pages || []).length} 处定位`)
            )) : h('div', { className: 'dsa-ask-hint', style: { padding: '10px 5px' } }, all.length ? '没有匹配的知识点。试试更短的关键词。' : '还没有知识点可定位。')),
            active ? h('div', { className: 'dsa-locator-preview' },
              h('div', { className: 'dsa-kicker' }, `${active.point.subject ? ({ math: '数学', physics: '物理', english: '英语', ai: '人工智能' }[active.point.subject] || active.point.subject) : '知识点'} / ${active.point.branch || active.point.chapter || ''}`),
              h('h4', {}, active.point.name),
              h('div', { className: 'dsa-meta-line' }, h('span', { className: 'dsa-chip' }, active.doc.title || active.doc.name), active.point.sourceAnchors?.matched ? h('span', { className: 'dsa-chip accent' }, `原书定位 · ${anchors.length} 处`) : h('span', { className: 'dsa-chip' }, '模型归纳')),
              anchors.length ? anchors.slice(0, 3).map((a, i) => h('div', { key: i, style: { marginTop: '9px' } },
                h('div', { className: 'dsa-source-page' }, a.page ? `原书第 ${a.page} 页 · ${a.matchedTerms?.slice(0, 3).join(' / ') || ''}` : '原文片段'),
                h('blockquote', {}, a.excerpt || '')
              )) : h('div', { className: 'dsa-note', style: { marginTop: '10px' } }, active.point.sourceAnchors?.note || '该资料没有可用的页码定位，可打开资料笔记查看全文。'),
              h('div', { className: 'dsa-practice-actions', style: { marginTop: '15px' } },
                h('button', { type: 'button', className: 'dsa-button primary', onClick: () => onPractice(active.key) }, '去练这个知识点'),
                h('button', { type: 'button', className: 'dsa-button', onClick: () => onOpenDoc(active.doc.id) }, '打开资料笔记')
              )
            ) : null
          )
        )
      )
    }

    function StudyWorkspace() {
      const [data, setData] = useState(null)
      const [assessment, setAssessment] = useState(null)
      const [model, setModel] = useState(null)
      const [limits, setLimits] = useState({ uploadChars: 120000 })
      const [loading, setLoading] = useState(true)
      const [error, setError] = useState('')
      const [notice, setNotice] = useState(null)
      const [dependencies, setDependencies] = useState(null)
      const [depBusy, setDepBusy] = useState('')
      const [tab, setTab] = useState('library')
      const [busy, setBusy] = useState('')
      const [jobProgress, setJobProgress] = useState(null)
      const [selectedId, setSelectedId] = useState('')
      const [importCommand, setImportCommand] = useState('')
      const [askCommand, setAskCommand] = useState('')
      const [askDoc, setAskDoc] = useState('all')
      const [question, setQuestion] = useState('')
      const [answerEntry, setAnswerEntry] = useState(null)
      const [draft, setDraft] = useState([])
      const [draftDirty, setDraftDirty] = useState(false)
      const [dragOver, setDragOver] = useState(false)
      const [focusPoint, setFocusPoint] = useState('')
      const [librarySubject, setLibrarySubject] = useState('')
      const [practiceSubject, setPracticeSubject] = useState('')
      const [locator, setLocator] = useState(null)
      const fileRef = useRef(null)
      const dragDepth = useRef(0)
      const BINARY_IMPORT = /\.(pdf|docx|docm|pptx|pptm|xlsx|xlsm|png|jpe?g|bmp|tiff?|webp)$/i

      const applyState = (state, resetDraft = false) => {
        setData(state)
        if (resetDraft) {
          setDraft(state.commands.map((c) => ({ ...c })))
          setDraftDirty(false)
        }
      }

      const refresh = async (quiet = false) => {
        if (!quiet) setBusy('refresh')
        try {
          const res = await api('GET', '/state')
          applyState(res.state, true)
          setAssessment(res.assessment || null)
          setModel(res.model)
          if (res.limits) setLimits(res.limits)
          setError('')
          if (!answerEntry && res.state.history?.length) setAnswerEntry(res.state.history[0])
        } catch (err) {
          setError(err.message)
        } finally {
          if (!quiet) setBusy('')
          setLoading(false)
        }
      }

      async function checkDependencies() {
        try {
          const res = await api('GET', '/dependencies')
          setDependencies(res.dependencies || null)
        } catch {
          // A background dependency probe must never block the study workspace.
          setDependencies(null)
        }
      }

      async function installDependencies() {
        if (depBusy) return
        setDepBusy('install')
        setError('')
        try {
          const res = await api('POST', '/dependencies/install', {})
          setDependencies(res.dependencies || null)
          if (res.dependencies?.ready) setNotice({ kind: 'success', text: '预处理依赖已就绪，现在可以读取 PDF、Office 文档和图片。' })
        } catch (err) {
          setError(err.message)
        } finally {
          setDepBusy('')
        }
      }

      useEffect(() => {
        refresh()
        checkDependencies()
      }, [])

      useEffect(() => {
        const onKey = (event) => {
          if ((event.ctrlKey || event.metaKey) && String(event.key).toLowerCase() === 'k') {
            event.preventDefault()
            setLocator((old) => old ? null : { query: '' })
          }
          if (event.key === 'Escape') setLocator(null)
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [])

      useEffect(() => {
        if (!data) return
        const importFirst = data.commands.find((c) => c.scope === 'import')
        const askFirst = data.commands.find((c) => c.scope === 'ask')
        if (!data.commands.some((c) => c.scope === 'import' && c.id === importCommand)) setImportCommand(importFirst?.id || '')
        if (!data.commands.some((c) => c.scope === 'ask' && c.id === askCommand)) setAskCommand(askFirst?.id || '')
        if (!data.documents.some((d) => d.id === selectedId)) setSelectedId(data.documents[0]?.id || '')
        if (askDoc !== 'all' && !data.documents.some((d) => d.id === askDoc)) setAskDoc('all')
      }, [data, importCommand, askCommand, selectedId, askDoc])

      useEffect(() => {
        if (tab === 'commands' && !draftDirty && data) {
          // Keep the editor synchronized with saved commands until the user starts editing.
          setDraft(data.commands.map((c) => ({ ...c })))
        }
      }, [tab])

      const documents = data?.documents || []
      const history = data?.history || []
      const selectedDoc = documents.find((d) => d.id === selectedId) || documents[0]
      const english = data?.english || null
      const importCommands = (data?.commands || []).filter((c) => c.scope === 'import')
      const askCommands = (data?.commands || []).filter((c) => c.scope === 'ask')
      const allPoints = useMemo(() => documents.reduce((sum, d) => sum + (d.points?.length || 0), 0), [documents])
      const attempts = data?.attempts || []
      const englishAttempts = english?.attempts || []
      const activeAnswer = answerEntry || history[0]
      useEffect(() => {
        if (!librarySubject) return
        const scoped = documents.filter((d) => documentSubject(d) === librarySubject)
        if (!scoped.length) { setLibrarySubject(''); return }
        if (!scoped.some((d) => d.id === selectedId)) setSelectedId(scoped[0].id)
      }, [documents, librarySubject, selectedId])

      async function importFiles(fileList) {
        const files = Array.from(fileList || []).filter(Boolean)
        if (!files.length || busy) return
        const total = files.length
        setError('')
        setNotice(null)
        setBusy('import')
        const imported = []
        const failed = []
        let singleNotice = null
        try {
          // 一次选择多份文件时按队列顺序处理：每份的成功结果立即保留，单份失败不会中断其它文件。
          for (let index = 0; index < files.length; index += 1) {
            const file = files[index]
            const position = total > 1 ? `第 ${index + 1}/${total} 份 · ` : ''
            try {
              const binary = BINARY_IMPORT.test(file.name || '')
              if (binary && file.size > Number(limits.uploadBytes || 80 * 1024 * 1024)) {
                throw new Error(`「${file.name}」约 ${(file.size / 1024 / 1024).toFixed(1)} MB，超过单份 ${Math.round(Number(limits.uploadBytes || 80 * 1024 * 1024) / 1024 / 1024)} MB 上限，请拆分后导入。`)
              }
              setNotice({ kind: 'info', text: `${position}第一步 · 导入文件：${binary ? `正在本机解析《${file.name}》（PDF / Office / 图片不走外部服务）…` : `正在读取《${file.name}》原文…`} 本步只保存原文；稍后由你点击开始提取或整理词条。` })
              let payload
              if (binary) {
                payload = { name: file.name, fileBase64: await fileToBase64(file), commandId: importCommand, defer: true }
              } else {
                let content = ''
                try {
                  content = await file.text()
                } catch {
                  throw new Error('浏览器无法读取该文件，请确认它是 UTF-8 / 纯文本，或改用受支持的 PDF / DOCX / XLSX / PPTX / 图片格式。')
                }
                if (!content.trim()) throw new Error('文件内容为空，无法提取。')
                if (content.length > (limits.uploadChars || 3000000)) {
                  throw new Error(`文件有 ${content.length.toLocaleString()} 字符，超过单份 ${Number(limits.uploadChars || 3000000).toLocaleString()} 字符上限，请拆分后导入。`)
                }
                payload = { name: file.name, content, commandId: importCommand, defer: true }
              }
              // Long documents run as a background host job. POST only queues
              // work (HTTP 202); short progress GETs carry both updates and the
              // final result, so a slow OCR/model call cannot time out the UI.
              const jobId = `import-${Date.now().toString(36)}-${index}-${Math.random().toString(36).slice(2, 10)}`
              payload.jobId = jobId
              setJobProgress({ jobId, docId: '', kind: 'import', fileName: file.name, stage: 'queued', detail: '正在导入文件…' })
              const res = await runBackgroundJob('/import', payload, jobId, (value) => {
                setJobProgress({ jobId, docId: '', kind: 'import', fileName: file.name, ...value })
                if (value.detail) setNotice({ kind: 'info', text: `${position}《${file.name}》${value.detail}` })
              })
              const doc = res.document
              setData((prev) => ({ ...prev, documents: [doc, ...(prev?.documents || [])] }))
              setSelectedId(doc.id)
              if (res.english && res.materialType !== 'wordbook') setLibrarySubject(documentSubject(doc))
              else setLibrarySubject('')
              imported.push({ id: doc.id, title: doc.title, english: Boolean(res.english), materialType: res.materialType })
              if (res.english) {
                const isWordbook = res.materialType === 'wordbook'
                const count = isWordbook ? (doc.words?.length || 0) : (doc.questions?.length || 0)
                const text = isWordbook
                  ? `《${doc.title}》已识别为英语单词书：${count} 个词条，已放入资料库的英语学科。可到知识图谱按 A–Z 或随机排版背诵，也可生成每日检测。`
                  : `《${doc.title}》已识别为英语题库：${count} 道题，${new Set((doc.questions || []).map((q) => q.section || '综合练习')).size} 个专项。已直接进入英语专项练习。`
                if (total === 1) singleNotice = { kind: 'success', text }
                if (isWordbook) setTab('library')
                else { setPracticeSubject('english'); setTab('practice') }
              } else if (res.pending) {
                setTab('library')
                const text = `《${doc.title}》已导入：原文 ${(doc.rawLength || 0).toLocaleString()} 字符已保存在本机。第一步导入完成，请点击「开始提取知识点」进入第二步。`
                if (total === 1) singleNotice = { kind: 'success', text }
              } else {
                setTab('library')
                const warnings = res.extraction?.warnings || []
                const large = res.extraction?.large
                const chunkText = large?.mode === 'chunked-map-reduce'
                  ? ` 长资料采用分块精读：共 ${large.chunks} 段，成功 ${large.completedChunks} 段${large.failedChunks?.length ? `、失败 ${large.failedChunks.length} 段` : ''}。`
                  : ''
                const text = `《${doc.title}》提取完成：${doc.points.length} 个知识点、${doc.relations.length} 条显式关系、${doc.questions.length} 道练习。${res.extraction?.method ? `文件解析方式：${res.extraction.method}。` : ''}${chunkText}${warnings.length ? ` 解析提示：${warnings.join('；')}` : ''}`
                if (total === 1) singleNotice = { kind: 'success', text }
              }
              if (total > 1 && index < total - 1) setNotice({ kind: 'info', text: `第 ${index + 1}/${total} 份《${doc.title}》已完成，正在处理下一份…` })
            } catch (err) {
              failed.push({ name: file.name, message: err.message || String(err) })
            }
          }
          await refresh(true)
          const failureText = failed.map((item) => `《${item.name}》：${item.message}`).join('；')
          if (total === 1) {
            if (singleNotice) setNotice(singleNotice)
            else if (failed.length) { setError(failed[0].message); setNotice(null) }
          } else if (imported.length) {
            const names = imported.slice(0, 8).map((item) => `《${item.title}》`).join('、') + (imported.length > 8 ? ` 等 ${imported.length} 份` : '')
            setNotice({ kind: failed.length ? 'error' : 'success', text: `批量导入完成：成功 ${imported.length} 份、失败 ${failed.length} 份。已导入 ${names}。${failureText ? ` 失败详情：${failureText}` : ''}` })
          } else {
            setError(`批量导入未完成：${failureText || '没有可导入的文件。'}`)
          }
        } finally {
          setJobProgress(null)
          setBusy('')
        }
      }

      function onFilePicked(event) {
        const files = Array.from(event.target.files || [])
        event.target.value = ''
        if (files.length) importFiles(files)
      }

      function onDrop(event) {
        event.preventDefault()
        dragDepth.current = 0
        setDragOver(false)
        if (busy) return
        const files = Array.from(event.dataTransfer?.files || [])
        if (files.length) importFiles(files)
      }

      async function deleteSelected() {
        if (!selectedDoc || busy) return
        if (typeof window !== 'undefined' && typeof window.confirm === 'function' && !window.confirm(`删除资料《${selectedDoc.title}》及其提取结果？此操作不会删除原始文件。`)) return
        setBusy('delete')
        setError('')
        try {
          await api('POST', '/documents/delete', { docId: selectedDoc.id })
          setData((prev) => ({ ...prev, documents: prev.documents.filter((d) => d.id !== selectedDoc.id) }))
          setNotice({ kind: 'success', text: `已从资料库移除《${selectedDoc.title}》。` })
          await refresh(true)
        } catch (err) {
          setError(err.message)
        } finally {
          setBusy('')
        }
      }

      async function reextractSelected() {
        if (!selectedDoc || busy) return
        setBusy('reextract')
        setError('')
        const pendingExtraction = !selectedDoc.points?.length && selectedDoc.processingStatus === 'pending'
        setNotice({ kind: 'info', text: pendingExtraction ? `第二步 · 提取知识点：开始处理《${selectedDoc.title || selectedDoc.name}》…` : `正在用 DSH 当前模型重新精读《${selectedDoc.title || selectedDoc.name}》的已保存原文；已有原文与提取结果会保留到新结果完整返回。` })
        try {
          const jobId = `import-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
          setJobProgress({ jobId, docId: selectedDoc.id, kind: pendingExtraction ? 'extract' : 'reextract', stage: 'queued', detail: '正在准备原文…' })
          const res = await runBackgroundJob('/documents/reextract', { docId: selectedDoc.id }, jobId, (value) => {
            setJobProgress({ jobId, docId: selectedDoc.id, kind: pendingExtraction ? 'extract' : 'reextract', ...value })
            if (value.detail) setNotice({ kind: 'info', text: pendingExtraction ? `第二步 · 处理《${selectedDoc.title || selectedDoc.name}》：${value.detail}` : `重新精读《${selectedDoc.title || selectedDoc.name}》：${value.detail}` })
          })
          applyState(res.state, false)
          if (res.assessment) setAssessment(res.assessment)
          const doc = res.document
          if (res.english) {
            const isWordbook = res.materialType === 'wordbook'
            const count = isWordbook ? (doc.words?.length || 0) : (doc.questions?.length || 0)
            setNotice({ kind: 'success', text: isWordbook ? `《${doc.title}》已拆分为 ${count} 个独立词条，可在知识图谱中按 A–Z 或随机排版背诵。` : `《${doc.title}》已整理为 ${count} 道英语练习题，已进入英语专项练习。` })
            if (isWordbook) { setLibrarySubject('english'); setTab('library') }
            else { setLibrarySubject(''); setPracticeSubject('english'); setTab('practice') }
            return
          }
          const large = doc.extraction?.large
          const chunkText = large?.mode === 'chunked-map-reduce' ? ` 长资料分块精读：${large.chunks} 段，成功 ${large.completedChunks} 段。` : ''
          setNotice({ kind: 'success', text: `《${doc.title}》重新精读完成：${doc.points.length} 个知识点、${doc.relations.length} 条显式关系、${doc.questions.length} 道专属练习。${chunkText}所有原书页码摘录、LaTeX 公式与能力口径已按新结构更新；上传本身仍不计能力分。` })
        } catch (err) {
          if (err.cancelled) setNotice({ kind: 'info', text: err.message })
          else { setError(err.message); setNotice(null) }
        } finally {
          setJobProgress(null)
          setBusy('')
        }
      }

      async function cancelActiveJob() {
        const jobId = jobProgress?.jobId || ACTIVE_JOB_ID
        if (!jobId) return
        try {
          await api('POST', '/jobs/cancel', { jobId })
          setNotice({ kind: 'info', text: '已发出停止请求，正在停止当前提取任务…' })
        } catch (err) {
          setError(err.message)
        }
      }

      async function repairSelectedFailedChunks() {
        if (!selectedDoc || busy) return
        const failedCount = Number(selectedDoc.extraction?.large?.failedChunks?.length) || 0
        setBusy('repair')
        setError('')
        setNotice({ kind: 'info', text: `正在只补读《${selectedDoc.title || selectedDoc.name}》的 ${failedCount} 个失败片段；已成功的片段保持不动，原有点击记录与作答不会重置。` })
        try {
          const jobId = `import-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
          const res = await runBackgroundJob('/documents/retry-failed', { docId: selectedDoc.id }, jobId, (value) => {
            if (value.detail) setNotice({ kind: 'info', text: `补读《${selectedDoc.title || selectedDoc.name}》：${value.detail}` })
          })
          applyState(res.state, false)
          if (res.assessment) setAssessment(res.assessment)
          const remaining = Number(res.remainingChunks) || 0
          const resultText = remaining
            ? `成功补回 ${res.repairedChunks || 0}/${res.attemptedChunks || 0} 个片段，仍有 ${remaining} 个片段未成功，可以稍后再次点击补齐。`
            : '失败片段已全部恢复，原有知识点与作答记录保持不变。'
          setNotice({ kind: remaining ? 'error' : 'success', text: `《${res.document?.title || selectedDoc.title}》补读完成：${resultText}` })
        } catch (err) {
          setError(err.message)
          setNotice(null)
        } finally {
          setBusy('')
        }
      }

      async function submitQuestion() {
        if (busy) return
        if (!question.trim()) {
          setError('请先写下你的问题。')
          return
        }
        setError('')
        setBusy('ask')
        setNotice({ kind: 'info', text: '正在把资料证据、预命令与问题交给 DSH 当前模型，请稍候…' })
        try {
          const res = await api('POST', '/ask', { question: question.trim(), commandId: askCommand, docId: askDoc })
          setData((prev) => ({ ...prev, history: [res.entry, ...(prev?.history || [])].slice(0, 40) }))
          setAnswerEntry(res.entry)
          setQuestion('')
          setNotice({ kind: 'success', text: '回答已生成，并保存到本机问答记录。' })
        } catch (err) {
          setError(err.message)
          setNotice(null)
        } finally {
          setBusy('')
        }
      }

      function updateDraft(next) {
        setDraft(next)
        setDraftDirty(true)
      }

      function addCommand(scope) {
        const now = Date.now().toString(36)
        updateDraft([...draft, { id: `custom-${now}-${Math.random().toString(36).slice(2, 7)}`, title: scope === 'import' ? '新的导入预设' : '新的问答预设', scope, description: '', prompt: '' }])
      }

      function removeCommand(id) {
        updateDraft(draft.filter((c) => c.id !== id))
      }

      async function saveCommands() {
        if (busy) return
        setError('')
        setBusy('save')
        try {
          const res = await api('POST', '/commands', { commands: draft })
          setData((prev) => ({ ...prev, commands: res.commands }))
          setDraft(res.commands.map((c) => ({ ...c })))
          setDraftDirty(false)
          setNotice({ kind: 'success', text: '预命令已保存。下一次导入或提问将立即使用新设定。' })
        } catch (err) {
          setError(err.message)
        } finally {
          setBusy('')
        }
      }

      async function restoreCommands() {
        if (busy) return
        if (typeof window !== 'undefined' && typeof window.confirm === 'function' && !window.confirm('恢复为三条内置预命令？当前保存的自定义预命令将被替换（资料与问答记录不受影响）。')) return
        setError('')
        setBusy('restore')
        try {
          const res = await api('POST', '/commands/restore', {})
          setData((prev) => ({ ...prev, commands: res.commands }))
          setDraft(res.commands.map((c) => ({ ...c })))
          setDraftDirty(false)
          setNotice({ kind: 'success', text: '已恢复内置预命令。' })
        } catch (err) {
          setError(err.message)
        } finally {
          setBusy('')
        }
      }

      async function clearHistory() {
        if (busy || !history.length) return
        setBusy('clear')
        try {
          await api('POST', '/history/clear', {})
          setData((prev) => ({ ...prev, history: [] }))
          setAnswerEntry(null)
          setNotice({ kind: 'success', text: '问答记录已清空，资料不受影响。' })
        } catch (err) {
          setError(err.message)
        } finally {
          setBusy('')
        }
      }

      async function recordAttempt(docId, questionId, correct, response) {
        const res = await api('POST', '/attempts', { docId, questionId, correct, ...(response ? { response } : {}) })
        if (res.state) setData(res.state)
        if (res.assessment) setAssessment(res.assessment)
        setNotice({ kind: 'success', text: correct ? '已记录作答：答对。这次练习证据已计入对应学科的目标就绪度。' : '已记录作答：答错。解析已展开，能力分数按真实练习证据更新。' })
      }

      async function updateEnglishPreference(wordLayout) {
        try {
          const res = await api('POST', '/english/preferences', { wordLayout })
          setData((prev) => ({ ...prev, english: res.english }))
          setNotice({ kind: 'success', text: wordLayout === 'random' ? '已切换为随机排版，并重新打乱单词本顺序。' : '已切换为 A–Z 顺序排版。' })
        } catch (err) { setError(err.message); throw err }
      }

      async function generateEnglishDaily(body) {
        try {
          const res = await api('POST', '/english/daily', body)
          setData((prev) => ({ ...prev, english: res.state.english }))
          setNotice({ kind: 'success', text: `已生成今日单词清单：${res.session.count} 词，${res.session.mode === 'sequential' ? '顺序抽取' : '随机抽取'}。可逐词显示释义并自测。` })
          return res
        } catch (err) { setError(err.message); throw err }
      }

      async function checkEnglishDaily(body) {
        try {
          const res = await api('POST', '/english/daily/check', body)
          setData((prev) => ({ ...prev, english: res.state.english }))
          setNotice({ kind: 'success', text: body.known ? '已标记为记住了，该词移出待复习。' : '已标记为还没记住，该词加入待复习。' })
          return res
        } catch (err) { setError(err.message); throw err }
      }

      async function recordEnglishAttempt(docId, questionId, correct, response) {
        try {
          const res = await api('POST', '/english/attempt', { docId, questionId, correct, response })
          setData((prev) => ({ ...prev, english: res.state.english }))
          setNotice({ kind: 'success', text: correct ? '已记录英语作答：答对。' : '已记录英语作答：答错，已展开参考答案与解析。' })
          return res
        } catch (err) { setError(err.message); throw err }
      }

      function openLocator(target = {}) {
        setLocator({ query: target.name || '', key: target.docId && target.pointId ? `${target.docId}::${target.pointId}` : '' })
      }

      const tabs = [
        ['library', '资料库', documents.length],
        ['practice', '练习', attempts.length + englishAttempts.length],
        ['ability', '能力评估', assessment?.overall?.averageScore ?? 0],
        ['graph', '知识图谱', allPoints + documents.reduce((n, d) => n + (d.words?.length || 0), 0)],
        ['ask', '资料问答', history.length],
        ['commands', '预命令', draft.length],
      ]

      const groupedPoints = useMemo(() => {
        const map = new Map()
        for (const p of selectedDoc?.points || []) {
          const c = p.chapter || '未分章'
          if (!map.has(c)) map.set(c, [])
          map.get(c).push(p)
        }
        return [...map.entries()]
      }, [selectedDoc])

      function renderLibrary() {
        if (!documents.length) {
          return h('div', { className: 'dsa-card dsa-empty' },
            h('div', { className: 'dsa-empty-mark' }, '§'),
            h('h3', {}, '从一份资料开始研究'),
            h('p', {}, '在上方选择导入预命令，然后把 Markdown、TXT、PDF、Word / Excel / PowerPoint 或图片拖进来。DSH 当前模型会按你的预命令生成可复习的知识结构。'),
            h('div', { className: 'dsa-steps' },
              h('span', { className: 'dsa-step' }, h('b', {}, '01'), '选择预命令'),
              h('span', { className: 'dsa-step' }, h('b', {}, '02'), '导入文件'),
              h('span', { className: 'dsa-step' }, h('b', {}, '03'), '模型提取'),
              h('span', { className: 'dsa-step' }, h('b', {}, '04'), '回看与提问')
            )
          )
        }
        if (!librarySubject) {
          const pendingOf = (doc) => doc.processingStatus === 'pending' || (!doc.materialType && !(doc.points?.length) && !(doc.questions?.length) && !doc.model)
          const kindLabel = (doc) => doc.materialType === 'wordbook' ? '英语单词书' : doc.materialType === 'qbank' ? '英语题库' : pendingOf(doc) ? '待提取' : `${subjectInfo(documentSubject(doc)).name} · 已提取`
          const activeFor = (doc) => jobProgress && (jobProgress.docId === doc.id || (jobProgress.kind === 'import' && !jobProgress.docId))
          const pendingSelected = selectedDoc && pendingOf(selectedDoc) ? selectedDoc : null
          return h('div', {},
            h('div', { className: 'dsa-subject-bar' },
              h('div', {}, h('div', { className: 'dsa-kicker' }, 'LIBRARY / FILES & FOLDERS'), h('h2', { style: { fontSize: '20px', margin: '1px 0 0', fontFamily: '"Noto Serif SC",Georgia,serif' } }, '我的资料文件夹')),
              h('span', { className: 'dsa-kicker' }, `共 ${documents.length} 份资料 · 导入后由你决定何时提取`)
            ),
            h('div', { className: 'dsa-workflow-strip' },
              h('span', {}, h('b', {}, '第一步'), ' 导入文件（保存原文）'),
              h('span', {}, '→'),
              h('span', {}, h('b', {}, '第二步'), ' 提取知识点（可随时停止、查看进度）'),
              h('span', {}, '→'),
              h('span', {}, h('b', {}, '分类'), ' 提取后自动识别数学 / 物理 / 英语 / 人工智能并归入学科')
            ),
            jobProgress ? h('div', { className: 'dsa-card', style: { padding: '12px 16px', marginBottom: '12px' } },
              h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', justifyContent: 'space-between' } },
                h('div', {}, h(Spinner), ' ', h('b', {}, jobProgress.kind === 'import' ? '正在导入文件' : '正在提取知识点'), ' · ', jobProgress.detail || '处理中…'),
                h('button', { type: 'button', className: 'dsa-button quiet small', onClick: cancelActiveJob }, '停止当前流程')
              )
            ) : null,
            documents.length ? h('div', { className: 'dsa-folder-grid', style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(250px,1fr))', gap: '12px' } }, documents.map((doc) => {
              const pending = pendingOf(doc)
              const running = activeFor(doc)
              const active = selectedDoc?.id === doc.id
              const words = doc.words?.length || 0
              return h('article', { key: doc.id, className: `dsa-card dsa-folder-card${active ? ' active' : ''}`, style: { padding: '14px 16px', borderTop: active ? '3px solid #1c4d6f' : undefined } },
                h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' } },
                  h('span', { className: 'dsa-chip' }, kindLabel(doc)),
                  pending ? h('span', { className: 'dsa-chip', style: { color: '#a56b20' } }, '原文已导入') : h('span', { className: 'dsa-chip accent' }, '已提取')
                ),
                h('h3', { style: { margin: '4px 0 3px', fontSize: '16px' } }, doc.title || doc.name),
                h('div', { className: 'dsa-doc-file' }, doc.name || ''),
                h('div', { className: 'dsa-doc-meta', style: { marginTop: '6px' } }, pending
                  ? `${((doc.rawLength || 0) / 10000).toFixed(1)} 万字 · 等待提取`
                  : `${doc.points?.length || 0} 知识点 · ${doc.questions?.length || 0} 题${words ? ` · ${words} 词` : ''}`),
                running ? h('div', { style: { marginTop: '8px' } }, h(Spinner), ' ', doc.id === jobProgress.docId ? (doc.points?.length ? '重新精读中…' : '提取知识点中…') : '导入解析中…') : null,
                h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' } },
                  pending ? h('button', { type: 'button', className: 'dsa-button primary small', disabled: Boolean(busy) || Boolean(running), onClick: () => { setSelectedId(doc.id); setTab('library') } }, '查看 / 开始提取') : h('button', { type: 'button', className: 'dsa-button primary small', onClick: () => { setSelectedId(doc.id); setLibrarySubject(documentSubject(doc) || 'other') } }, '打开文件夹'),
                  !pending ? h('span', { className: 'dsa-kicker', style: { alignSelf: 'center' } }, formatTime(doc.createdAt)) : null
                )
              )
            })) : null,
            pendingSelected ? h('section', { className: 'dsa-card', style: { marginTop: '14px', padding: '18px 20px' } },
              h('div', { className: 'dsa-kicker' }, 'STEP 02 / KNOWLEDGE EXTRACTION'),
              h('h2', { style: { margin: '3px 0 6px', fontSize: '21px', fontFamily: '"Noto Serif SC",Georgia,serif' } }, pendingSelected.title || pendingSelected.name),
              h('p', { style: { color: 'var(--dsa-muted)' } }, '文件已保存在本机。点击开始后，DSH 当前模型会读取原文、提取知识点与公式推导；长资料会分窗读取，失败窗口自动缩小重试。你可以随时停止，原文与此前任何学习记录都不会丢。'),
              pendingSelected.extraction?.method || pendingSelected.rawLength ? h('div', { className: 'dsa-meta-line' }, h('span', {}, `解析方式：${pendingSelected.extraction?.method || 'text'}`), h('span', {}, `${(pendingSelected.rawLength || 0).toLocaleString()} 字符`)) : null,
              pendingSelected.extraction?.warnings?.length ? h('div', { className: 'dsa-extract-warn' }, pendingSelected.extraction.warnings.join('；')) : null,
              activeFor(pendingSelected) ? h('div', { style: { marginTop: '12px' } },
                h('div', { style: { marginBottom: '8px' } }, h(Spinner), ' ', jobProgress?.detail || '正在提取…'),
                (jobProgress?.total || 0) > 1 ? h('progress', { max: jobProgress.total, value: jobProgress.done || 0, style: { width: '100%', height: '10px' } }) : null,
                h('div', { style: { marginTop: '8px', display: 'flex', gap: '8px', alignItems: 'center' } }, h('span', { className: 'dsa-kicker' }, '实时状态'), h('span', {}, `${jobProgress?.stage || 'queued'} · ${jobProgress?.done || 0}/${jobProgress?.total || 1}`), h('button', { type: 'button', className: 'dsa-button quiet small', onClick: cancelActiveJob }, '停止提取'))
              ) : h('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '12px' } },
                h('button', { type: 'button', className: 'dsa-button primary', disabled: Boolean(busy), onClick: reextractSelected }, busy === 'reextract' ? h(React.Fragment, {}, h(Spinner), '正在启动提取…') : '开始提取知识点'),
                h('button', { type: 'button', className: 'dsa-button quiet small', disabled: Boolean(busy), onClick: deleteSelected }, '移除文件')
              )
            ) : null
          )
        }
        const visibleDocuments = documents.filter((doc) => documentSubject(doc) === librarySubject)
        const activeMeta = subjectInfo(librarySubject)
        const subjectBar = h('div', { className: 'dsa-subject-bar' },
          h('div', { className: 'dsa-subject-filter', role: 'group', 'aria-label': '资料库学科' },
            h('button', { type: 'button', className: 'dsa-subject-chip', style: { '--chip': '#1c4d6f' }, onClick: () => { setLibrarySubject(''); } }, '← 全部学科'),
            SUBJECT_META.map((meta) => h('button', { key: meta.id, type: 'button', className: `dsa-subject-chip${librarySubject === meta.id ? ' active' : ''}`, style: { '--chip': meta.color }, onClick: () => { setLibrarySubject(meta.id); const first = documents.find((d) => documentSubject(d) === meta.id); if (first) setSelectedId(first.id) } }, subjectGlyphSvg(meta.id, 12), `${meta.name} ${documents.filter((d) => documentSubject(d) === meta.id).length}`))
          ),
          h('span', { className: 'dsa-kicker' }, `${activeMeta.latin} · ${visibleDocuments.length} 份资料`)
        )
        if (selectedDoc?.materialType === 'wordbook') {
          return h('div', {}, subjectBar, h('div', { className: 'dsa-card dsa-english-section', style: { marginBottom: '12px' } },
            h('div', { className: 'dsa-detail-head' },
              h('div', {},
                h('div', { className: 'dsa-kicker' }, 'READING NOTE / 英语单词书'),
                h('h2', { className: 'dsa-detail-title' }, selectedDoc.title || selectedDoc.name),
                h('div', { className: 'dsa-meta-line' }, h('span', {}, selectedDoc.name), h('span', {}, formatTime(selectedDoc.createdAt)), h('span', { className: 'dsa-chip accent' }, '本地识别 · 英语单词书'), h('span', {}, `${selectedDoc.words?.length || 0} 个词条`))
              ),
              h('button', { type: 'button', className: 'dsa-button quiet small', disabled: Boolean(busy), onClick: deleteSelected }, busy === 'delete' ? '删除中…' : '移除资料')
            ),
            h(EnglishWordbookPanel, { documents: documents.filter((d) => d.materialType === 'wordbook'), english, onPreference: updateEnglishPreference, onDailyGenerate: generateEnglishDaily, onDailyCheck: checkEnglishDaily })
          ))
        }
        if (selectedDoc?.materialType === 'qbank') {
          return h('div', {}, subjectBar, h('div', { className: 'dsa-card dsa-english-section' },
            h('div', { className: 'dsa-kicker' }, 'ENGLISH QUESTION BANK / 英语题库'),
            h('h2', {}, selectedDoc.title || selectedDoc.name),
            h('p', {}, `本地识别到 ${selectedDoc.questions?.length || 0} 道题、${new Set((selectedDoc.questions || []).map((q) => q.section || '综合练习')).size} 个专项。英语题库不会画成逻辑关系图，而是直接进入专项练习。`),
            h('button', { type: 'button', className: 'dsa-button primary', onClick: () => { setPracticeSubject('english'); setTab('practice') } }, '进入英语专项练习 →'),
            h('button', { type: 'button', className: 'dsa-button quiet small', style: { marginLeft: '8px' }, disabled: Boolean(busy), onClick: deleteSelected }, '移除资料')
          ))
        }
        return h('div', {},
          subjectBar,
          h('div', { className: 'dsa-library-grid' },
          h('aside', { className: 'dsa-card dsa-index' },
            h('div', { className: 'dsa-panel-head' }, h('span', { className: 'dsa-kicker' }, `${activeMeta.latin} LIBRARY`), h('span', { className: 'dsa-count' }, `${visibleDocuments.length} 份`)),
            h('div', { className: 'dsa-doc-list' }, visibleDocuments.map((doc) => h('button', {
              key: doc.id,
              type: 'button',
              className: `dsa-doc-item${selectedDoc && doc.id === selectedDoc.id ? ' active' : ''}`,
              onClick: () => setSelectedId(doc.id),
            },
              h('div', { className: 'dsa-doc-title' }, doc.title || doc.name),
              h('div', { className: 'dsa-doc-meta' }, `${doc.points?.length || 0} 知识点 · ${doc.questions?.length || 0} 题`),
              h('div', { className: 'dsa-doc-file' }, doc.name)
            )))
          ),
          selectedDoc ? h('article', { className: 'dsa-card dsa-detail' },
            h('div', { className: 'dsa-detail-head' },
              h('div', { style: { minWidth: 0 } },
                h('div', { className: 'dsa-kicker', style: { marginBottom: '4px' } }, 'READING NOTE / 资料笔记'),
                h('h2', { className: 'dsa-detail-title' }, selectedDoc.title || selectedDoc.name),
                h('div', { className: 'dsa-meta-line' },
                  h('span', {}, selectedDoc.name),
                  h('span', {}, formatTime(selectedDoc.createdAt)),
                  selectedDoc.commandTitle ? h('span', { className: 'dsa-chip accent' }, selectedDoc.commandTitle) : null,
                  selectedDoc.extraction?.method ? h('span', { className: 'dsa-chip' }, `文件解析 · ${selectedDoc.extraction.method}`) : null,
                  selectedDoc.model ? h('span', {}, `${selectedDoc.model.provider} / ${selectedDoc.model.model}`) : null
                )
              ),
              h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' } },
                (selectedDoc.extraction?.large?.failedChunks?.length || 0) > 0 ? h('button', { type: 'button', className: 'dsa-button primary small', title: '只补读上次失败的片段；自动缩小窗口并保留已成功的内容', disabled: Boolean(busy) || !((selectedDoc.rawLength || selectedDoc.rawText?.length) > 0), onClick: repairSelectedFailedChunks }, busy === 'repair' ? h(React.Fragment, {}, h(Spinner), '补读失败片段中…') : `补齐失败片段（${selectedDoc.extraction.large.failedChunks.length}）`) : null,
                h('button', { type: 'button', className: `${selectedDoc.extraction?.large?.failedChunks?.length ? 'dsa-button quiet' : 'dsa-button primary'} small`, title: '用 DSH 当前模型按最新版百科结构与公式推导标准重新整理这份资料', disabled: Boolean(busy) || !((selectedDoc.rawLength || selectedDoc.rawText?.length) > 0), onClick: reextractSelected }, busy === 'reextract' ? h(React.Fragment, {}, h(Spinner), '重新精读中…') : '重新精读 · 升级结构'),
                h('button', { type: 'button', className: 'dsa-button quiet small', disabled: Boolean(busy), onClick: deleteSelected }, busy === 'delete' ? '删除中…' : '移除资料')
              )
            ),
            selectedDoc.extraction?.warnings?.length ? h('div', { className: 'dsa-extract-warn', role: 'note' }, `本地解析提示：${selectedDoc.extraction.warnings.join('；')}`) : null,
            h('div', { className: 'dsa-summary' },
              h('div', { className: 'dsa-kicker' }, selectedDoc.rawAnalysis ? 'MODEL ANALYSIS / 模型分析原文' : 'ABSTRACT / 核心摘要'),
              h(Markdown, { text: selectedDoc.summary || '模型没有返回摘要。' }),
              selectedDoc.note ? h('div', { className: 'dsa-note' }, selectedDoc.note) : null
            ),
            (selectedDoc.points?.length || 0) > 0 ? h('section', { className: 'dsa-section' },
              h('h3', { className: 'dsa-section-title' }, '知识点层级', h('span', { className: 'dsa-count' }, selectedDoc.points.length)),
              groupedPoints.map(([chapter, list]) => h('div', { className: 'dsa-chapter', key: chapter },
                h('div', { className: 'dsa-chapter-title' }, chapter),
                list.map((point, idx) => h('div', { key: point.id || `${chapter}-${point.name}-${idx}`, className: 'dsa-kp' },
                  h('div', { className: 'dsa-kp-head' },
                    h('span', { className: 'dsa-kp-index' }, String(idx + 1).padStart(2, '0')),
                    h('span', { className: 'dsa-kp-name' }, point.name)
                  ),
                  point.definition ? h(Markdown, { text: point.definition }) : null,
                  point.subpoints?.length ? h(SubpointsBlock, { items: point.subpoints }) : null,
                  point.keyFormula ? h(FormulaBlock, { formula: point.keyFormula }) : null,
                  point.derivation?.length ? h(DerivationBlock, { steps: point.derivation }) : null,
                  point.why ? h('div', { className: 'dsa-why' }, h('b', {}, '理解要点  '), h(Markdown, { text: point.why })) : null,
                  point.tags?.length ? h('div', { className: 'dsa-tags' }, point.tags.map((tag) => h('span', { key: tag, className: 'dsa-tag' }, `# ${tag}`))) : null
                ))
              ))
            ) : null,
            (selectedDoc.questions?.length || 0) > 0 ? h('section', { className: 'dsa-section' },
              h('h3', { className: 'dsa-section-title' }, '练习与解析', h('span', { className: 'dsa-count' }, selectedDoc.questions.length)),
              selectedDoc.questions.map((q, qi) => h('details', { className: 'dsa-question', key: q.id || qi },
                h('summary', {}, h('span', { className: 'dsa-qtype' }, q.type || '简答'), h('span', { style: { minWidth: 0 } }, h(Markdown, { text: q.question || '' }))),
                h('div', { className: 'dsa-answer' },
                  q.options?.length ? h('ol', { style: { margin: '0 0 10px', paddingLeft: '21px', fontSize: '12.7px', lineHeight: 1.8 } }, q.options.map((opt, oi) => h('li', { key: oi }, h(Markdown, { text: opt })))) : null,
                  h('div', { className: 'dsa-answer-label' }, '参考答案 REFERENCE'),
                  h(Markdown, { text: q.answer }),
                  q.explanation ? h('div', { className: 'dsa-why' }, h('b', {}, '解析  '), h(Markdown, { text: q.explanation })) : null,
                  h('div', { className: 'dsa-tags' }, q.point ? h('span', { className: 'dsa-tag' }, `关联：${q.point}`) : null,
                    h('span', { className: 'dsa-tag' }, q.sourceKind === 'textbook-exercise' ? '原书习题/例题' : (q.generated ? '系统兜底专属题' : '专属练习')),
                    q.sourcePage ? h('span', { className: 'dsa-tag' }, `原书第 ${q.sourcePage} 页`) : null)
                )
              ))
            ) : null,
            (selectedDoc.relations?.length || 0) > 0 ? h('section', { className: 'dsa-section' },
              h('h3', { className: 'dsa-section-title' }, '显式关系', h('span', { className: 'dsa-count' }, selectedDoc.relations.length)),
              selectedDoc.relations.map((rel) => h('div', { className: 'dsa-rel', key: rel.id || `${rel.from}-${rel.to}-${rel.type}` },
                h('b', {}, `${rel.from} —${rel.type}→ ${rel.to}`),
                rel.evidence ? h('small', {}, rel.evidence) : null
              ))
            ) : null
          ) : null
          )
        )
      }

      function renderAsk() {
        return h('div', {},
          h('section', { className: 'dsa-card dsa-ask-card' },
            h('div', { className: 'dsa-kicker', style: { marginBottom: '9px' } }, 'ASK THE LIBRARY / 基于资料提问'),
            h('div', { className: 'dsa-ask-controls' },
              h('label', { className: 'dsa-field' }, h('span', {}, '回答预命令'),
                h('select', { className: 'dsa-select', value: askCommand, disabled: Boolean(busy), onChange: (e) => setAskCommand(e.target.value) },
                  askCommands.map((c) => h('option', { key: c.id, value: c.id }, c.title))
                )
              ),
              h('label', { className: 'dsa-field' }, h('span', {}, '证据范围'),
                h('select', { className: 'dsa-select', value: askDoc, disabled: Boolean(busy), onChange: (e) => setAskDoc(e.target.value) },
                  h('option', { value: 'all' }, `整个资料库（${documents.length} 份）`),
                  documents.map((d) => h('option', { key: d.id, value: d.id }, `仅《${d.title || d.name}》`))
                )
              )
            ),
            h('textarea', {
              className: 'dsa-textarea dsa-question-input',
              value: question,
              rows: 3,
              disabled: Boolean(busy),
              placeholder: '例如：用一个容易理解的方式解释梯度下降，并告诉我它和损失函数的关系。',
              onChange: (e) => setQuestion(e.target.value),
              onKeyDown: (e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') submitQuestion()
              },
            }),
            h('div', { className: 'dsa-ask-actions' },
              h('span', { className: 'dsa-ask-hint' }, '模型只把已提取资料作为优先证据；资料不足时会明确说明。⌘/Ctrl + Enter 发送'),
              h('button', { type: 'button', className: 'dsa-button primary', disabled: Boolean(busy) || !documents.length, onClick: submitQuestion },
                busy === 'ask' ? h(React.Fragment, {}, h(Spinner), '模型思考中…') : '向 DSH 当前模型提问'
              )
            ),
            askCommands.find((c) => c.id === askCommand)?.description ? h('div', { className: 'dsa-ask-hint', style: { marginTop: '7px' } }, `预设说明：${askCommands.find((c) => c.id === askCommand).description}`) : null
          ),
          h('div', { className: 'dsa-ask-grid' },
            h('aside', { className: 'dsa-card dsa-history' },
              h('div', { className: 'dsa-panel-head' }, h('span', { className: 'dsa-kicker' }, 'THREADS'), h('button', { type: 'button', className: 'dsa-button quiet small', disabled: Boolean(busy) || !history.length, onClick: clearHistory }, '清空')),
              history.length === 0 ? h('div', { className: 'dsa-ask-hint', style: { padding: '8px 5px' } }, '还没有问答记录。') : history.map((entry) => h('button', {
                key: entry.id,
                type: 'button',
                className: `dsa-history-item${activeAnswer && activeAnswer.id === entry.id ? ' active' : ''}`,
                onClick: () => setAnswerEntry(entry),
              },
                h('div', { className: 'dsa-history-q' }, entry.question),
                h('div', { className: 'dsa-history-meta' }, `${formatTime(entry.createdAt)} · ${entry.docTitle}`)
              ))
            ),
            h('article', { className: 'dsa-card dsa-answer-card' },
              activeAnswer ? h(React.Fragment, {},
                h('div', { className: 'dsa-kicker' }, 'ANSWER NOTE / 回答'),
                h('h2', { className: 'dsa-answer-title' }, activeAnswer.question),
                h('div', { className: 'dsa-meta-line', style: { marginBottom: '10px' } },
                  h('span', { className: 'dsa-chip accent' }, activeAnswer.commandTitle),
                  h('span', {}, activeAnswer.docTitle),
                  h('span', {}, `${activeAnswer.model?.provider || ''} / ${activeAnswer.model?.model || ''}`),
                  h('span', {}, formatTime(activeAnswer.createdAt))
                ),
                h('div', { className: 'dsa-answer-body' }, h(Markdown, { text: activeAnswer.answer }))
              ) : h('div', { className: 'dsa-empty', style: { minHeight: '230px', padding: '35px 20px' } },
                h('div', { className: 'dsa-empty-mark' }, '?'),
                h('h3', {}, documents.length ? '把一个疑问交给资料库' : '先导入资料，再提问'),
                h('p', {}, documents.length ? '选择回答预命令与证据范围，模型会基于知识点摘要与原文证据作答，并把回答保存在本机。' : '资料库为空时，没有可供检索的证据。到「资料库」导入一份文件后再回来。')
              )
            )
          )
        )
      }

      function renderCommands() {
        return h('div', {},
          h('div', { className: 'dsa-alert info', style: { marginBottom: '15px' } }, '预命令是你为模型预先写好的任务指令。导入时套用「导入提取」预设并调用 DSH 当前模型；问答时套用「资料问答」预设。插件会自动附加结构化协议或资料证据，不需要在这里填写任何 API Key。'),
          h(CommandEditor, { draft, scope: 'import', onChange: updateDraft, onAdd: addCommand, onRemove: removeCommand }),
          h(CommandEditor, { draft, scope: 'ask', onChange: updateDraft, onAdd: addCommand, onRemove: removeCommand }),
          h('div', { className: 'dsa-actions-bar' },
            h('span', { className: draftDirty ? 'dsa-dirty' : 'dsa-clean' }, draftDirty ? '● 有尚未保存的更改' : '已与保存的预命令同步'),
            h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
              h('button', { type: 'button', className: 'dsa-button', disabled: Boolean(busy), onClick: restoreCommands }, '恢复内置预设'),
              h('button', { type: 'button', className: 'dsa-button primary', disabled: Boolean(busy) || !draftDirty, onClick: saveCommands }, busy === 'save' ? h(React.Fragment, {}, h(Spinner), '保存中…') : '保存预命令')
            )
          )
        )
      }

      return h('div', { className: 'dsa-root' },
        h('style', {}, CSS),
        h('header', { className: 'dsa-hero' },
          h('div', {},
            h('div', { className: 'dsa-eyebrow' }, 'RESEARCH ARCHIVE · DSH NATIVE PLUGIN'),
            h('h1', { className: 'dsa-title' }, '学习研究档案'),
            h('p', { className: 'dsa-subtitle' }, '把资料变成可回看的知识结构。导入提取与资料问答都直接使用 DSH 当前模型，不需要在插件里配置额外的 API。')
          ),
          h('div', { className: 'dsa-hero-tools' },
            h('button', { type: 'button', className: 'dsa-button primary small', title: '快速搜索知识点并定位原书页码与摘录（Ctrl/⌘ + K）', disabled: Boolean(busy) || !documents.length, onClick: () => openLocator({}) }, '⌕ 定位知识点'),
            h('span', { className: 'dsa-model-pill', title: model?.available ? `当前路由：${model.provider} / ${model.model}` : '请先在 DSH 选择模型' },
              h('i', { className: `dsa-dot${model?.available ? '' : ' off'}` }),
              model?.available ? h(React.Fragment, {}, 'DSH 当前模型 ', h('strong', {}, model.model)) : '尚未选择模型'
            ),
            h('button', { type: 'button', className: 'dsa-button quiet small', disabled: Boolean(busy), onClick: () => refresh(false) }, busy === 'refresh' ? h(Spinner) : '↻', '刷新')
          )
        ),
        error ? h('div', { className: 'dsa-alert error', role: 'alert' }, h('span', {}, error), h('button', { type: 'button', className: 'dsa-alert-close', 'aria-label': '关闭错误提示', onClick: () => setError('') }, '×')) : null,
        notice ? h('div', { className: `dsa-alert ${notice.kind || 'info'}`, role: 'status' }, h('span', {}, notice.text), h('button', { type: 'button', className: 'dsa-alert-close', 'aria-label': '关闭提示', onClick: () => setNotice(null) }, '×')) : null,
        dependencies && (!dependencies.ready || !dependencies.ocr?.available) ? h('section', { className: `dsa-card dsa-deps-card${dependencies.ready ? ' soft' : ''}`, role: 'status' },
          h('div', { className: 'dsa-deps-copy' },
            h('span', { className: 'dsa-kicker' }, 'PREPROCESSING / 本机预处理组件'),
            h('strong', {}, dependencies.ready ? '文字与模型提取可用，OCR 图片读取未启用' : '还缺少本机文件解析组件'),
            !dependencies.ready ? h('p', {}, `缺少 Python 包：${dependencies.missing?.join('、') || '未检测到预处理运行环境'}。点击右侧按钮会自动下载并安装到当前 Python；首次使用需要联网，安装完成后无需重复操作。`,
              dependencies.installHint ? h('code', { className: 'dsa-deps-command' }, dependencies.installHint) : null) : null,
            !dependencies.ocr?.available ? h('p', {}, `${dependencies.ocr?.reason || '当前系统无法使用 OCR。'} 文本层 PDF、Office 文档、文本资料与英语词书/题库仍可正常读取；扫描件和图片需要 Windows 10/11 及对应 OCR 语言组件。`) : null
          ),
          h('div', { className: 'dsa-deps-actions' },
            !dependencies.ready ? h('button', { type: 'button', className: 'dsa-button primary', disabled: Boolean(depBusy), onClick: installDependencies }, depBusy === 'install' ? h(React.Fragment, {}, h(Spinner), '正在下载安装…') : '自动安装缺失依赖') : null,
            h('button', { type: 'button', className: 'dsa-button quiet small', disabled: Boolean(depBusy), onClick: checkDependencies }, '重新检测')
          )
        ) : null,
        loading ? h('div', { className: 'dsa-card dsa-loading' }, h('span', { className: 'dsa-spinner' }), '正在打开学习研究档案…') : h(React.Fragment, {}, 
          h('nav', { className: 'dsa-tabs', role: 'tablist', 'aria-label': '学习研究档案导航' }, tabs.map(([id, label, count]) => h('button', {
            key: id,
            type: 'button',
            role: 'tab',
            'aria-selected': tab === id,
            className: `dsa-tab${tab === id ? ' active' : ''}`,
            onClick: () => setTab(id),
          }, label, h('span', { className: 'dsa-count' }, count)))),
          tab === 'library' ? h(React.Fragment, {},
            h('section', {
              className: `dsa-card dsa-import-card${dragOver ? ' drag' : ''}`,
              onDragEnter: (e) => { e.preventDefault(); dragDepth.current += 1; setDragOver(true) },
              onDragOver: (e) => { e.preventDefault() },
              onDragLeave: (e) => { e.preventDefault(); dragDepth.current -= 1; if (dragDepth.current <= 0) setDragOver(false) },
              onDrop,
            },
              h('div', { className: 'dsa-import-copy' },
                h('h2', {}, dragOver ? '松手，让模型开始阅读' : '导入即提取 · 由 DSH 模型执行预命令'),
                h('p', {}, '支持 Markdown / TXT / CSV / JSON / TeX、PDF、Word / Excel / PowerPoint 与图片。可一次选择或多选拖入多份文件，按队列逐份导入；每份完成即保留，单份失败不影响其它文件。模型会把资料归入数学 / 物理 / 英语 / AI 的百科分支，再生成讲解、公式推导与 LaTeX 公式。'),
                h('p', { className: 'dsa-import-meta' }, 'PDF / Office / 图片在本机解析，扫描版 PDF 使用 Windows 内置 OCR；随后才把文字交给 DSH 当前模型。英语单词书与题库在本地自动分流，无需调用模型。')
              ),
              h('div', { className: 'dsa-import-controls' },
                h('label', { style: { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' } },
                  h('span', { className: 'dsa-kicker' }, '导入预命令'),
                  h('select', { className: 'dsa-select', value: importCommand, disabled: Boolean(busy), onChange: (e) => setImportCommand(e.target.value), 'aria-label': '导入时执行的预命令' },
                    importCommands.map((c) => h('option', { key: c.id, value: c.id }, c.title))
                  )
                ),
                h('button', { type: 'button', className: 'dsa-button primary', disabled: Boolean(busy) || !importCommands.length, onClick: () => fileRef.current && fileRef.current.click() },
                  busy === 'import' ? h(React.Fragment, {}, h(Spinner), '正在解析并精读…') : '选择文件（可多选）'
                ),
                h('input', { ref: fileRef, type: 'file', multiple: true, style: { display: 'none' }, accept: '.md,.markdown,.txt,.text,.csv,.json,.jsonl,.tex,.log,.rst,.yaml,.yml,.html,.htm,.xml,.pdf,.docx,.docm,.xlsx,.xlsm,.pptx,.pptm,.png,.jpg,.jpeg,.bmp,.tif,.tiff,.webp', onChange: onFilePicked })
              ),
              busy === 'import' ? h('div', { className: 'dsa-progress', 'aria-hidden': 'true' }) : null
            ),
            renderLibrary()
          ) : null,
          tab === 'practice' ? h(PracticeTab, { documents, attempts, focusKey: focusPoint, onAttempt: recordAttempt, onLocate: openLocator, subject: practiceSubject, onSubjectChange: setPracticeSubject, english, englishAttempts, onEnglishAttempt: recordEnglishAttempt, onDailyGenerate: generateEnglishDaily, onDailyCheck: checkEnglishDaily }) : null,
          tab === 'ability' ? h(AbilityTab, { assessment, onAssessment: setAssessment, onPractice: (subject) => { const first = documents.flatMap((d) => (d.points || []).filter((p) => !subject || subjectInfo(p.subject).id === subject).map((p) => ({ doc: d, point: p }))).find((item) => (item.doc.questions || []).some((q) => q.pointId === item.point.id || q.point === item.point.name)); if (first) setFocusPoint(`${first.doc.id}::${first.point.id}`); setPracticeSubject(subject || ''); setTab('practice') } }) : null,
          tab === 'graph' ? h(GraphTab, { documents, english, onPreference: updateEnglishPreference, onDailyGenerate: generateEnglishDaily, onDailyCheck: checkEnglishDaily }) : null,
          tab === 'ask' ? renderAsk() : null,
          tab === 'commands' ? renderCommands() : null,
          h('div', { className: 'dsa-footer-note' },
            h('span', {}, '所有资料与预命令保存在本机 DSH 数据目录；模型调用走 DeepSeek Harness 当前配置。'),
            h('span', {}, model?.available ? `当前模型：${model.label}${model.reasoningEffort ? ` · ${model.reasoningEffort}` : ''}` : '当前没有可用模型')
          ),
          locator ? h(QuickLocator, {
            documents,
            initial: locator,
            onClose: () => setLocator(null),
            onOpenDoc: (docId) => { setSelectedId(docId); setTab('library'); setLocator(null) },
            onPractice: (key) => { setFocusPoint(key); setTab('practice'); setLocator(null) },
          }) : null
        )
      )
    }

    function StudyGlyph({ size = 18 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('path', { d: 'M4 5.5c3.1-.8 5.8-.2 8 1.6 2.2-1.8 4.9-2.4 8-1.6v12c-3.1-.8-5.8-.2-8 1.6-2.2-1.8-4.9-2.4-8-1.6v-12Z' }),
        h('path', { d: 'M12 7.1v12' }),
        h('path', { d: 'M7 9.2h2.4M7 12.2h2.4M14.6 9.2H17M14.6 12.2H17' })
      )
    }

    function apply(ctx) {
      // First-class left-sidebar destination: the row selects the `main` key
      // below, so the archive opens directly without visiting the Plugins page.
      ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist',
        id: 'dsh-study-assistant',
        order: 5,
        label: () => '学习档案',
      }, StudyGlyph))
      ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main',
        key: 'dsh-study-assistant',
      }, function StudyMainPanel() {
        return h('div', { className: 'dsa-main-shell' }, h(StudyWorkspace))
      }))
      // Keep the previous entry as a secondary shortcut for users who already
      // look for the archive under Plugins.
      ctx.slots.inject('plugins.tab', () => ctx.slots.register({
        name: 'plugins.tab',
        id: 'dsh-study-assistant',
        order: 5,
        label: () => '学习档案',
      }, () => h(StudyWorkspace)))
    }

    return {
      name: 'dsh-study-assistant',
      inject: ['slots'],
      apply,
    }
  },
})
