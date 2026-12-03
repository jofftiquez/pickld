import { colors, radius } from '@/theme/tokens';

// The marketing pages' stylesheet, built from the app's tokens so no color or radius is hard-coded. One
// small inline <style> (no extra request); media queries do the phone-to-desktop layout, and motion only
// runs when the visitor hasn't asked to reduce it (AGENTS rule 11).
export const css = `
.mk{background:${colors.background};min-height:100vh;display:flex;flex-direction:column}
.mk *{box-sizing:border-box}
.mk img{display:block;max-width:100%;height:auto}
.mk-sr{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.mk-skip{position:absolute;left:12px;top:-60px;z-index:10;background:${colors.ink};color:${colors.surface}!important;padding:10px 14px;border-radius:${radius.thumbLg}px;font-weight:800}
.mk-skip:focus{top:12px}
.mk a:focus-visible,.mk button:focus-visible,.mk summary:focus-visible,.mk input:focus-visible{outline:3px solid ${colors.brandLink};outline-offset:2px}
.mk-wrap{width:100%;max-width:1120px;margin:0 auto;padding:0 20px}
.mk-top{background:${colors.surface};border-bottom:1px solid ${colors.divider}}
.mk-top .mk-wrap{display:flex;align-items:center;justify-content:space-between;gap:12px;height:64px}
.mk-nav{display:flex;align-items:center;gap:6px;list-style:none;margin:0;padding:0}
.mk-nav a{display:flex;align-items:center;min-height:44px;padding:0 10px;color:${colors.ink};text-decoration:none;font-weight:700;font-size:14px}
.mk-topnav{display:flex;align-items:center;gap:6px}
.mk-nav .mk-wide{display:none}
.mk-menu{position:relative}
.mk-menu summary{list-style:none;display:flex;align-items:center;gap:10px;min-height:44px;padding:0 14px;border-radius:${radius.pill}px;background:${colors.subtle};color:${colors.ink};font-weight:800;font-size:14px;cursor:pointer}
.mk-menu summary::-webkit-details-marker{display:none}
.mk-menu-icon,.mk-menu-icon::before,.mk-menu-icon::after{display:block;width:16px;height:2px;border-radius:2px;background:${colors.ink}}
.mk-menu-icon{position:relative}
.mk-menu-icon::before,.mk-menu-icon::after{content:'';position:absolute;left:0}
.mk-menu-icon::before{top:-5px}
.mk-menu-icon::after{top:5px}
.mk-menu[open] .mk-menu-icon{background:transparent}
.mk-menu[open] .mk-menu-icon::before{top:0;transform:rotate(45deg)}
.mk-menu[open] .mk-menu-icon::after{top:0;transform:rotate(-45deg)}
.mk-menu ul{position:absolute;right:0;top:calc(100% + 8px);z-index:20;width:min(280px,calc(100vw - 40px));list-style:none;margin:0;padding:8px;background:${colors.surface};border:1px solid ${colors.divider};border-radius:${radius.card}px;box-shadow:0 18px 40px -16px ${colors.scrim}}
.mk-menu a{display:flex;align-items:center;min-height:48px;padding:0 14px;border-radius:${radius.thumbLg}px;color:${colors.ink};text-decoration:none;font-weight:700;font-size:16px}
.mk-menu a:hover{background:${colors.subtle}}
@media (min-width:760px){.mk-nav .mk-wide{display:flex}.mk-menu{display:none}}
.mk-btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 22px;border:0;border-radius:${radius.pill}px;background:${colors.brand};color:${colors.surface}!important;font:inherit;font-weight:800;font-size:15px;text-decoration:none;cursor:pointer}
.mk-nav .mk-btn{min-height:40px;padding:0 16px;font-size:13px;margin-left:4px}
.mk .mk-eyebrow{display:inline-block;margin:0 0 14px;padding:6px 12px;border-radius:${radius.pill}px;background:${colors.brandTint};color:${colors.brandText};font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
.mk h1,.mk h2,.mk h3{color:${colors.ink};margin:0;font-weight:800}
.mk h1{font-size:clamp(42px,10vw,76px);line-height:1.02;letter-spacing:-.04em}
.mk h1 span{color:${colors.brandText}}
.mk h2{font-size:clamp(30px,6vw,46px);line-height:1.08;letter-spacing:-.035em}
.mk h3{font-size:19px;line-height:1.25;letter-spacing:-.01em}
.mk p{margin:0;color:${colors.inkSoft};font-size:16px;line-height:1.55}
.mk-lead{font-size:18px!important;max-width:34em}
.mk-hero{display:grid;gap:40px;padding-top:40px;padding-bottom:56px;align-items:center}
.mk-hero .mk-lead{margin-top:18px}
.mk-store{margin-top:26px;display:flex;flex-direction:column;align-items:flex-start;gap:12px}
.mk-store a{display:block;border-radius:${radius.thumbLg}px}
.mk-store img{width:auto;height:48px}
.mk-store-row{display:flex;flex-wrap:wrap;align-items:center;gap:12px}
.mk-soon{display:inline-flex;align-items:center;height:48px;padding:0 14px;border:1px dashed ${colors.border};border-radius:${radius.pill}px;color:${colors.muted};font-size:13px;font-weight:800}
.mk-dark .mk-soon{border-color:${colors.inkSoft};color:${colors.onDarkMuted}}
.mk .mk-store-note{font-size:15px;font-weight:700}
.mk-dark .mk-store-note{color:${colors.onDarkMuted}}
.mk-form{margin-top:26px;max-width:460px}
.mk-form label{display:block;font-size:13px;font-weight:700;color:${colors.ink};margin-bottom:6px}
.mk-form-row{display:flex;flex-wrap:wrap;gap:10px}
.mk-input{flex:1 1 220px;min-height:48px;padding:0 16px;border:1px solid ${colors.border};border-radius:${radius.pill}px;background:${colors.surface};color:${colors.ink};font:inherit;font-size:16px}
.mk-form .mk-btn{flex:1 0 auto;gap:10px}
.mk-btn:disabled{cursor:progress;opacity:.75}
.mk-spinner{width:16px;height:16px;flex:none;border:2px solid currentColor;border-right-color:transparent;border-radius:${radius.pill}px}
.mk-form-note{margin-top:10px!important;font-size:13px!important;color:${colors.muted}!important}
.mk-dark .mk-form label{color:${colors.surface}}
.mk-dark .mk-form-note{color:${colors.onDarkMuted}!important}
.mk-captcha:not(:empty){margin-top:10px}
.mk-code{letter-spacing:.3em;font-variant-numeric:tabular-nums}
.mk-form-error{margin-top:10px!important;font-size:14px!important;font-weight:700;color:${colors.danger}!important}
.mk-art{position:relative;display:flex;justify-content:center;padding:10px 0}
.mk-phone{position:relative;width:min(290px,76vw);border:8px solid ${colors.ink};border-radius:44px;overflow:hidden;background:${colors.ink};box-shadow:0 24px 60px -24px ${colors.scrim}}
.mk-phone img{width:100%}
.mk-phone-sm{width:min(250px,70vw)}
.mk-float{position:absolute;width:clamp(78px,22vw,120px);filter:drop-shadow(0 8px 14px ${colors.textShadow})}
.mk-float-a{top:-6px;left:calc(50% - min(290px,76vw)/2 - 44px);transform:rotate(-10deg)}
.mk-float-b{bottom:2%;right:calc(50% - min(290px,76vw)/2 - 40px);transform:rotate(8deg)}
.mk-section{padding:64px 0}
.mk-head{max-width:640px;margin-bottom:32px}
.mk-head p{margin-top:14px}
.mk-chips{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;list-style:none;margin:0;padding:0}
.mk-head-big{max-width:820px}
.mk-head-big h2{font-size:clamp(36px,8vw,64px);line-height:1.04;letter-spacing:-.04em}
.mk-head-big .mk-lead{margin-top:18px}
.mk-chip{background:${colors.surface};border-radius:${radius.banner}px;padding:16px;display:flex;flex-direction:column;gap:6px;height:100%;text-decoration:none}
.mk-moments-outro{text-align:center}
.mk-rows{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:56px}
.mk-row{display:grid;gap:24px;align-items:center;scroll-margin-top:16px}
.mk-fan{position:relative;width:100%;height:clamp(250px,66vw,360px)}
.mk-fan-card{position:absolute;left:50%;top:46%;width:clamp(140px,38vw,210px);aspect-ratio:3/4;border-radius:${radius.card}px;overflow:hidden;border:4px solid ${colors.surface};background:${colors.photoPlaceholder};box-shadow:0 18px 40px -18px ${colors.scrim};transform-origin:50% 135%}
.mk .mk-fan-card img{width:100%;height:100%;object-fit:cover}
.mk-fan-card::after{content:'';position:absolute;inset:55% 0 0;background:linear-gradient(transparent,${colors.scrim})}
.mk-fan-card span{z-index:1;position:absolute;left:12px;bottom:10px;color:${colors.surface};font-weight:800;font-size:15px;text-shadow:0 1px 6px ${colors.textShadow}}
.mk-fan-0{z-index:3;transform:translate(-50%,-50%)}
.mk-fan-1{z-index:2;transform:translate(-50%,-50%) rotate(-13deg)}
.mk-fan-2{z-index:1;transform:translate(-50%,-50%) rotate(13deg)}
.mk-row-text{display:flex;flex-direction:column;gap:8px}
.mk-row-text b{font-size:clamp(30px,6vw,44px);font-weight:800;line-height:1.05;letter-spacing:-.035em;overflow-wrap:break-word}
.mk .mk-row-text h3{font-size:22px}
.mk-row-text p{max-width:28em}
.mk-row-text h2{font-size:clamp(30px,6vw,44px);line-height:1.05;letter-spacing:-.035em;overflow-wrap:break-word}
.mk .mk-row-ask{color:${colors.ink};font-weight:700}
.mk-row-text h4{margin:10px 0 0;color:${colors.brandText};font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
.mk-ideas{display:flex;flex-wrap:wrap;gap:8px;list-style:none;margin:0;padding:0}
.mk-ideas li{background:${colors.surface};color:${colors.ink};border-radius:${radius.pill}px;padding:8px 14px;font-size:15px;line-height:1.35}
.mk-rows-page{margin-top:48px}
.mk-panels{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:56px}
.mk-panel{padding:8px 0}
.mk-panel h3{font-size:clamp(26px,5vw,34px);letter-spacing:-.03em;margin-top:14px}
.mk-panel .mk-lead{margin-top:12px}
.mk-step-n{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:50%;background:${colors.brandTint};color:${colors.brandText};font-weight:800;font-size:18px}
.mk-pill-new{display:inline-block;padding:5px 12px;border-radius:${radius.pill}px;background:${colors.brandTint};color:${colors.brandText};font-weight:800;font-size:12px;letter-spacing:.08em;text-transform:uppercase}
.mk-points{list-style:none;margin:20px 0 0;padding:0;display:flex;flex-direction:column;gap:12px}
.mk-points li{position:relative;padding-left:28px;color:${colors.ink};font-size:16px;line-height:1.45}
.mk-points li::before{content:'';position:absolute;left:4px;top:7px;width:10px;height:10px;border-radius:50%;background:${colors.brand}}
.mk .mk-subhead{margin:48px 0 16px;font-size:clamp(24px,4.5vw,30px);letter-spacing:-.025em}
.mk-card h4{margin:0;color:${colors.ink};font-size:17px;font-weight:800}
.mk-rows-more{display:flex;width:fit-content;margin:56px auto 0}
.mk-chip b{color:${colors.brandText};font-size:16px;font-weight:800}
.mk-chip span{color:${colors.muted};font-size:14px;line-height:1.35}
.mk-dark{background:${colors.ink}}
.mk-dark h2,.mk-dark h3{color:${colors.surface}}
.mk-dark p{color:${colors.onDarkMuted}}
.mk-dark a:not(.mk-btn){color:${colors.surface}}
.mk-split{display:grid;gap:40px;align-items:center}
.mk-olivia{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;list-style:none;margin:28px 0;padding:0}
.mk-olivia li{background:${colors.surface};border-radius:${radius.banner}px;padding:8px;aspect-ratio:1;display:flex;align-items:center;justify-content:center}
.mk-olivia img{max-height:100%;width:auto}
.mk-link{display:inline-flex;align-items:center;min-height:44px;font-weight:800;font-size:16px}
.mk-cards{display:grid;gap:14px;list-style:none;margin:0;padding:0}
.mk-card{background:${colors.surface};border-radius:${radius.card}px;padding:22px;display:flex;flex-direction:column;gap:8px}
.mk-card .mk-pill{align-self:flex-start;padding:5px 12px;border-radius:${radius.pill}px;background:${colors.brandTint};color:${colors.brandText};font-weight:800;font-size:13px}
.mk-note{margin-top:18px!important;font-size:15px!important}
.mk-pair{display:flex;justify-content:center;gap:16px}
.mk-pair .mk-phone{width:min(230px,42vw);border-width:6px;border-radius:34px}
.mk-pair .mk-phone:last-child{margin-top:40px}
.mk-faq{display:flex;flex-direction:column;gap:10px}
.mk-faq details{background:${colors.surface};border-radius:${radius.banner}px}
.mk-faq summary{cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:56px;padding:14px 18px;font-weight:800;font-size:17px;color:${colors.ink}}
.mk-faq summary::-webkit-details-marker{display:none}
.mk-faq summary::after{content:'+';font-size:24px;line-height:1;color:${colors.brandText}}
.mk-faq details[open] summary::after{content:'–'}
.mk-faq details p{padding:0 18px 18px;max-width:780px}
.mk-final{border-radius:${radius.card}px;padding:36px 24px;display:flex;flex-direction:column;gap:12px}
.mk-final .mk-form,.mk-final .mk-store{margin-top:12px}
.mk-foot{background:${colors.ink};padding:56px 0 32px;margin-top:auto}
.mk-foot .mk-wrap{display:flex;flex-direction:column;gap:40px}
.mk-foot-main{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:36px 24px}
.mk-foot-brand{grid-column:1/-1;display:flex;flex-direction:column;gap:14px}
.mk .mk-foot-brand p{color:${colors.onDarkMuted};font-size:16px;max-width:22em}
.mk .mk-foot-brand .mk-foot-soon{align-self:flex-start;padding:6px 12px;border-radius:${radius.pill}px;background:${colors.brandTint};color:${colors.brandText};font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
.mk .mk-foot-col h2{color:${colors.surface};font-size:13px;line-height:1.4;letter-spacing:.08em;text-transform:uppercase}
.mk-foot-col ul{list-style:none;margin:10px 0 0;padding:0}
.mk-foot a{display:inline-flex;align-items:center;min-height:44px;color:${colors.onDarkMuted};font-size:16px;font-weight:700;text-decoration:none}
.mk-foot a:hover{color:${colors.surface};text-decoration:underline}
.mk-foot small{display:block;padding-top:24px;border-top:1px solid ${colors.inkSoft};color:${colors.onDarkMuted};font-size:14px}
.mk-packs{display:flex;flex-direction:column;gap:16px}
.mk-pack{background:${colors.surface};border-radius:${radius.card}px;padding:22px}
.mk-pack-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}
.mk-pack-head p{flex-basis:100%;margin-top:4px}
.mk-kind{padding:4px 10px;border-radius:${radius.pill}px;background:${colors.subtle};color:${colors.ink};font-size:12px;font-weight:800;letter-spacing:.04em;text-transform:uppercase}
.mk-kind-free{background:${colors.brandTint};color:${colors.brandText}}
.mk-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;list-style:none;margin:16px 0 0;padding:0}
.mk-grid li{background:${colors.subtle};border-radius:${radius.thumbLg}px;aspect-ratio:1;padding:10px;display:flex;align-items:center;justify-content:center}
.mk-grid img{max-height:100%;width:auto}
.mk-quote{margin:0;background:${colors.surface};border-radius:${radius.card}px;padding:32px 26px;display:flex;flex-direction:column;gap:18px}
.mk-quote blockquote{margin:0;color:${colors.ink};font-size:clamp(26px,5vw,34px);font-weight:800;line-height:1.15;letter-spacing:-.025em}
.mk-quote figcaption{color:${colors.muted};font-size:14px;font-weight:700}
.mk-timeline{list-style:none;margin:0;padding:0 0 0 28px;border-left:3px solid ${colors.brandTint};display:flex;flex-direction:column;gap:36px;max-width:720px}
.mk-timeline li{position:relative;display:flex;flex-direction:column;gap:8px}
.mk-timeline li::before{content:'';position:absolute;left:-40px;top:0;width:16px;height:16px;border-radius:50%;background:${colors.brand};border:3px solid ${colors.background}}
.mk-timeline h2{font-size:clamp(26px,5vw,34px)}
.mk .mk-when{color:${colors.brandText};font-size:13px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
.mk-video{position:relative;display:block;aspect-ratio:16/9;border-radius:${radius.card}px;overflow:hidden;background:${colors.ink}}
.mk-video img{width:100%;height:100%;object-fit:cover}
.mk-video iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.mk-play{position:absolute;left:20px;bottom:20px;width:64px;height:64px;border-radius:50%;background:${colors.brand};box-shadow:0 10px 30px -8px ${colors.scrim}}
.mk-play::after{content:'';position:absolute;left:25px;top:19px;border-style:solid;border-width:13px 0 13px 20px;border-color:transparent transparent transparent ${colors.surface}}
.mk-status{padding:56px 0 72px;max-width:620px}
.mk-status p{margin-top:12px}
.mk-cl-hero{padding:40px 0 28px}
.mk-cl-hero .mk-lead{margin-top:14px}
.mk .mk-cl-empty{padding:8px 0 80px}
.mk-cl-list{list-style:none;margin:0;padding:0 0 72px;display:flex;flex-direction:column;gap:56px}
.mk-cl-release{display:grid;gap:16px;border-top:1px solid ${colors.border};padding-top:28px;scroll-margin-top:16px}
.mk-cl-meta{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}
.mk .mk-cl-date{color:${colors.muted};font-size:14px;font-weight:700}
.mk-cl-section{display:grid;gap:24px;justify-items:center;background:${colors.surface};border-radius:${radius.card}px;padding:22px;margin-top:16px}
.mk-cl-section>div{justify-self:stretch}
.mk-cl-section .mk-points{margin-top:14px}
.mk .mk-cl-section h3{font-size:22px}
.mk-phone.mk-cl-phone{width:220px;border-width:6px;border-radius:32px}
.mk .mk-cl-thanks{margin-top:22px}
.mk .mk-cl-thanks a{color:${colors.brandLink};font-weight:700}
@media (min-width:720px){
  .mk-chips{grid-template-columns:repeat(4,minmax(0,1fr))}
  .mk-cards{grid-template-columns:repeat(3,minmax(0,1fr))}
  .mk-panels{gap:72px}
  .mk-cards.mk-cards-2{grid-template-columns:repeat(2,minmax(0,1fr))}
  .mk-grid{grid-template-columns:repeat(6,minmax(0,1fr))}
  .mk-olivia{grid-template-columns:repeat(8,minmax(0,1fr))}
  .mk-foot-main{grid-template-columns:1.6fr repeat(3,minmax(0,1fr))}
  .mk-foot-brand{grid-column:auto}
}
@media (min-width:900px){
  .mk-hero{grid-template-columns:1.1fr .9fr;padding-top:72px;padding-bottom:88px}
  .mk-section{padding:96px 0}
  .mk-split{grid-template-columns:1fr 1fr;gap:64px}
  .mk-split-flip>:first-child{order:2}
  .mk-rows{gap:24px}
  .mk-row{grid-template-columns:1fr 1fr;gap:64px}
  .mk-fan{height:420px}
  .mk-fan-card{width:250px}
  .mk-row-flip>:first-child{order:2}
  .mk-timeline{flex-direction:row;max-width:none;padding:28px 0 0;border-left:0;border-top:3px solid ${colors.brandTint};gap:32px}
  .mk-timeline li{flex:1}
  .mk-timeline li::before{left:0;top:-41px}
  .mk-final{padding:56px;align-items:center;text-align:center}
  .mk-final .mk-form{margin-left:auto;margin-right:auto;width:100%}
  .mk-final .mk-store{align-items:center}
  .mk-final .mk-store-row{justify-content:center}
  .mk-float-a{left:calc(50% - 215px)}
  .mk-float-b{right:calc(50% - 215px)}
  .mk-olivia{grid-template-columns:repeat(4,minmax(0,1fr))}
  .mk-cl-hero{padding:64px 0 36px}
  .mk-cl-release{grid-template-columns:200px 1fr;gap:40px}
  .mk-cl-meta{position:sticky;top:20px;align-self:start;flex-direction:column;align-items:flex-start}
  .mk-cl-section{grid-template-columns:1fr 190px;gap:32px;align-items:start;padding:26px 28px}
  .mk-cl-section.mk-cl-noshot{grid-template-columns:1fr}
  .mk-phone.mk-cl-phone{width:190px}
}
@media (prefers-reduced-motion:no-preference){
  html{scroll-behavior:smooth}
  .mk-btn{transition:transform .15s ease}
  .mk-btn:hover:not(:disabled){transform:translateY(-1px)}
  .mk-spinner{animation:mk-spin .8s linear infinite}
  @keyframes mk-spin{to{transform:rotate(360deg)}}
  .mk-chip{transition:transform .15s ease}
  .mk-chip:hover{transform:translateY(-2px)}
  .mk-fan-card{transition:transform .3s ease}
  .mk-row:hover .mk-fan-1{transform:translate(-50%,-50%) rotate(-18deg)}
  .mk-row:hover .mk-fan-2{transform:translate(-50%,-50%) rotate(18deg)}
  .mk-float{animation:mk-bob 5s ease-in-out infinite}
  .mk-float-b{animation-delay:-2.5s}
  @keyframes mk-bob{50%{translate:0 -8px}}
}
`;
