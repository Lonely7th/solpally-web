import { escape } from "./site.mjs";

const version = "1.0";
const documents = {
  privacy: {
    title: "国内安卓版隐私政策",
    intro: "本政策说明 Solpally 国内安卓版在你浏览角色、注册登录、使用 AI 对话或购买会员时，如何处理个人信息以及如何行使你的权利。",
    sections: [
      ["手机号登录与腾讯云短信", "注册或登录时，我们处理你的中国大陆手机号码及短信验证码，用于验证号码控制权、防止冒用和维护账号。为发送验证码，我们将手机号、验证码及有效期参数交给腾讯云短信服务。验证码有效期为 5 分钟，核验成功后不能再次使用。系统使用带密钥的摘要关联手机号和账号，并保存核验所需的摘要及发送和尝试次数，用于登录和防止滥用。我们不会为此读取手机短信、通讯录或通话记录。"],
      ["AI 对话、语音与个人资料", "聊天时，我们处理你的消息、角色、对话历史、摘要、记忆和你提供的偏好，用于生成回复、翻译、维持上下文和提供站内主动留言。启用语音时，生成的回复文本可由语音服务处理，以合成角色语音。具体 AI 服务商和处理目的见 App 内的 AI 与隐私授权说明。昵称、头像和自我介绍等资料可按需要填写；选择上传头像时，我们处理你选中的图片。请避免在对话中输入身份证号、银行卡号、密码或他人的隐私信息。"],
      ["微信支付与订单", "购买会员时，App 会通过微信 OpenSDK 调起微信。我们向微信支付提供完成交易所需的商户订单号、商品说明、金额和应用标识，并从微信支付核对交易号、支付状态、金额及时间。我们使用这些信息开通会员、提供订单查询、核对退款和处理账务。微信支付由财付通支付科技有限公司提供；微信端的账户、付款和风控信息由其按自身规则处理。Solpally 不收集你的微信支付密码或银行卡完整号码。"],
      ["服务运行与信息保存", "为维护服务，我们处理必要的网络信息、设备平台和应用版本、请求和运行日志、使用记录及你主动提交的反馈。我们按实现处理目的所需的期限保存信息。验证码过期后不能用于登录；账号注销后按流程清理账号、聊天和角色记忆等数据。为对账、依法留存或防止重复领取体验，可能保留必要的交易记录和去标识化的资格记录。我们会依据适用法律保护保存和传输中的个人信息。"],
      ["你的选择与权利", "你可以在 App 中查看或修改个人资料，管理 AI 授权或申请注销账号。你也可以通过本页联系邮箱申请访问、复制、更正或删除个人信息，或就个人信息处理提出投诉。为保护账号，我们可能核验申请人的身份。撤回 AI 授权后，相关 AI 功能可能无法继续使用。"],
      ["未成年人保护", "如你未满十八周岁，请与监护人共同阅读本政策并遵守 App 的适用年龄规则。若监护人发现未成年人的信息被不当处理，可通过本页邮箱联系我们。"],
    ],
  },
  terms: {
    title: "国内安卓版用户协议",
    intro: "本协议适用于由 Solpally 官网所列运营方提供的国内 Android 版，包括账号、AI 角色互动和会员服务。",
    sections: [
      ["账号与短信验证", "部分公开内容可供访客浏览。使用聊天或订单等账号功能时，请使用你有权使用的中国大陆手机号码完成短信验证。请妥善保护验证码和登录会话。国内安卓版账号独立，iOS 账号中的聊天记录和会员权益不会自动同步。若号码发生变更或账号可能被冒用，请及时联系我们。"],
      ["AI 互动与使用规则", "角色内容由人工智能生成，可能不准确。请自行判断，避免将输出作为医疗、法律、财务等专业决策的依据。请依法使用服务，尊重他人隐私和合法权益，并遵守有关内容规则。你可通过应用内举报或联系邮箱反馈不当内容和账号问题。"],
      ["微信支付与月会员", "国内安卓版通过微信支付单次购买会员，每次购买对应 30 天会员权益，不自动扣费。购买前请核对套餐、金额、有效期和账号。支付结果以服务端核对的微信支付订单状态为准。会员期间可续购同档套餐，有效期按确认后的订单顺延；到期后可手动续购。可在 App 的订单页查看订单和会员信息。"],
      ["支付异常与退款", "如遇重复扣费、付款后未开通、退款或其他交易争议，请通过应用内反馈或本页邮箱联系我们，并提供相应订单号。退款按适用法律和订单情况处理，通过微信支付原路退回。订单退款后，相应会员权益会按核实结果调整。"],
      ["个人信息、账号注销与协议更新", "有关手机号、腾讯云短信、AI 和微信支付的信息处理见国内安卓版隐私政策。你可以在 App 提交账号注销。我们会通过适当方式告知重要条款变更，并在依法需要时重新征求同意。"],
      ["适用规则与争议处理", "本协议依照中华人民共和国法律解释与执行。争议可先通过本页联系方式协商，协商不成时可依法通过有管辖权的机构解决。协议中的说明不影响你依法享有的消费者和个人信息保护权利。"],
    ],
  },
};

export function androidLegalPage(config, kind) {
  const doc = documents[kind];
  const isPrivacy = kind === "privacy";
  const contact = escape(config.supportEmail);
  const title = escape(doc.title);
  const canonical = escape(new URL(`/android/${kind}`, config.siteUrl).href);
  const other = isPrivacy ? "terms" : "privacy";
  return `<!doctype html>
<html lang="zh-Hans">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title} — Solpally</title>
  <link rel="canonical" href="${canonical}">
  <link rel="stylesheet" href="/styles.css">
</head>
<body>
  <main id="main">
    <article class="document wrap">
      <a class="text-link" href="/">← 返回 Solpally 官网</a>
      <header class="document-heading">
        <p class="eyebrow">Solpally · 国内 Android 版</p>
        <h1>${title}</h1>
        <p class="lead">${escape(doc.intro)}</p>
        <p class="small-note">版本 ${version} · 运营方：${escape(config.operatorName)}</p>
      </header>
      <div class="document-body">
        ${doc.sections.map(([heading, body]) => `<section><h2>${escape(heading)}</h2><p>${escape(body)}</p></section>`).join("\n")}
        <section><h2>联系我们</h2><p>请通过 <a href="mailto:${contact}">${contact}</a> 联系 Solpally。</p></section>
        <p><a class="text-link" href="/android/${other}">${escape(documents[other].title)}</a></p>
      </div>
    </article>
  </main>
</body>
</html>`;
}
