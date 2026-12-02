import {articles,brands} from './site';
import supplemental from '../data/supplemental.json';
import {researchByBrandId} from './brand-research';
export const extraArticles=supplemental;
export const directories=[
 {path:'/brands/',title:'20家机场品牌档案｜编辑顺序、套餐与来源',description:'按固定编辑顺序整理20家机场品牌，逐一列出历史套餐、线路宣传、订阅权限、优惠限制及资料来源。',kind:'brands'},
 {path:'/knowledge/',title:'专线网络知识与原创研究中心',description:'阅读30篇原创专线研究，围绕线路证据、价格口径、性能测量、客户端权限与选购场景建立判断方法。',kind:'knowledge'},
 {path:'/tools/',title:'专线选购工具中心｜套餐比较、预算与证据分析',description:'使用套餐匹配、2至4款比较、优惠计算、流量预算、兼容性查询和本地测试数据分析工具，明确未知数据。',kind:'tools'},
 {path:'/search/',title:'全站搜索｜品牌、套餐与专线研究',description:'检索品牌资料、套餐名称、术语和原创研究文章。搜索结果为本地构建索引，不收集搜索历史。',kind:'search'},
 {path:'/faq/',title:'专线选购FAQ｜60个常见问题与证据边界',description:'按线路知识、价格、性能测试、客户端与年度治理整理60条可见问答，解释选购与验证中的常见误区。',kind:'faq'},
 {path:'/sitemap/',title:'网站导航｜全部已完成研究与品牌档案',description:'浏览专线机场推荐已完成的栏目、30篇原创研究、品牌档案、年度专题和工具页面，不列入待建设空页。',kind:'sitemap'},
 {path:'/about/',title:'关于专线机场推荐｜独立商业研究门户',description:'了解专线机场推荐的研究范围、资料来源、商业属性及编辑立场，区分本站与服务商官方。',kind:'about'},
 {path:'/editorial-policy/',title:'编辑与推广政策｜证据等级和纠错流程',description:'公开固定编辑顺序、商业推广关系、套餐证据等级、历史价格口径、测试门槛和资料纠错规则。',kind:'policy'},
 {path:'/privacy/',title:'隐私说明｜本地工具、搜索与外部链接',description:'说明静态网站本地计算、搜索行为、浏览器存储、第三方推广链接与敏感测试资料的处理边界。',kind:'privacy'},
 {path:'/contact/',title:'联系与资料纠错｜来源提交要求',description:'了解资料纠错需要提供的原始来源、套餐范围与记录时间。联系渠道待站点运营者配置，不使用假表单。',kind:'contact'}
];
export const routes=[{path:'/',title:'专线机场推荐',modifiedAt:'2026-12-02'},...articles,...extraArticles,...directories,...brands.map(b=>({path:`/brands/${b.id}/`,title:`${b.name}品牌档案`,modifiedAt:researchByBrandId(b.id)?.reviewedAt??b.observedAt}))];
export const routeSet=new Set(routes.map(r=>r.path));
