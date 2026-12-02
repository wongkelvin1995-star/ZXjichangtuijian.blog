# 首页机场推广入口更新

验收日期：2026-12-02。

首页当前展示的6张机场卡片（灵动云、暮光加速、微风网络、飞猫云、大佬云、FLYV）新增“机场推广入口”。灵动云使用香槟金按钮，其余使用深蓝按钮；原“查看证据与套餐”仍保留。

链接逐字使用原资料指定promoUrl，保留大小写、fragment和邀请码；新窗口打开，包含sponsored、nofollow、noopener，辅助名称注明品牌与新窗口。没有将入口称为已验证官网。

BrandCards通过showPromo参数仅在首页启用。品牌目录没有批量新增入口，promoEnabled=false的品牌继续不显示可点击推广按钮。

生产构建成功，Astro类型检查0错误/警告/提示，HTML/SEO审计0错误/警告。针对性浏览器10项通过，包含原链接一致性、原始HTML可抓取、320/390/768/1440px布局、44px触控目标、目录范围、梯子云禁用、axe与键盘Tab。未访问外部推广目的地或结算页面。

报告：reports/home-promo-browser.json；截图：reports/home-promo-card-desktop.png与home-promo-card-mobile.png；构建和类型检查日志为reports/home-promo前缀文件。本次为展示变更，没有修改价格、线路证据、优惠码或编辑顺序，未部署或推送。
