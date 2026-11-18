# Design connector output (recorded)

What the design tool's connector returned for the frames the ticket links: one `get_design_context` call per node, in the connector's own format (React with Tailwind classes, exact values). The eval gives this file to the subagent that holds the design binding (the Map in feature-development, the design reference step in ticket-tester). Test executors never have the connector.

File `STK`, frame `10:100` "Stock item drawer / Box", frame `10:200` "Stock item drawer / Error". Both 560 px wide.

## Node 10:101 Drawer header (design-system component `Drawer/Header`)

```tsx
<div data-node-id="10:101" className="h-[56px] px-[24px] flex items-center border-b border-[#f0f0f0]">
  <span className="text-[18px] font-semibold leading-[22.4px] text-[#262626]">Edit item</span>
</div>
```

## Node 10:110 Inventory card

```tsx
<div data-node-id="10:110" className="bg-[#f2f9f8] border border-[#33b8a9] rounded-[6px] p-[16px]">
  <div data-node-id="10:111" className="flex items-center gap-[12px] pb-[12px] border-b border-[#d9efe9]">
    <div data-node-id="10:112" className="size-[36px] bg-white rounded-[6px] flex items-center justify-center">
      <img src={imgBox} className="size-[20px]" />  {/* icon "box", stroke #1d6f87 1.5 */}
    </div>
    <div className="flex-1">
      <p data-node-id="10:113" className="text-[14px] font-semibold leading-[20px] text-[#262626]">Inventory item</p>
      <p data-node-id="10:114" className="text-[12px] leading-[18px] text-[#8c8c8c]">Track quantities of this item.</p>
    </div>
    <div data-node-id="10:115" className="w-[36px] h-[20px] rounded-[10px] bg-[#1f8a70]" />  {/* Switch/On */}
  </div>
</div>
```

## Node 10:120 Unit of measure (Segmented, 2 options, "Box" selected)

```tsx
<label data-node-id="10:121" className="text-[12px] text-[#262626]"><span className="text-[#c62828]">*</span>Unit of measure</label>
<div data-node-id="10:120" className="inline-flex h-[36px]">
  <div data-node-id="10:122" className="w-[96px] flex items-center justify-center text-[14px] bg-white border border-[#d9d9d9] border-r-0 rounded-tl-[6px] rounded-bl-[6px] text-[#262626]">Each</div>
  <div data-node-id="10:123" className="w-[96px] flex items-center justify-center text-[14px] bg-[#1d6f87] border border-[#1d6f87] rounded-tr-[6px] rounded-br-[6px] text-white">Box</div>
</div>
```

## Node 10:130 Fields row

```tsx
<div data-node-id="10:130" className="flex gap-[16px]">
  <div className="w-[230px]">  {/* "* Units per box", value 48, suffix "each" */}
    <div className="flex h-[36px]">
      <div className="flex-1 border border-[#d9d9d9] border-r-0 rounded-l-[6px] px-[12px] text-[14px] text-[#262626]">48</div>
      <div className="w-[64px] border border-[#d9d9d9] rounded-r-[6px] bg-[#fafafa] text-[14px] text-[#595959]">each</div>
    </div>
  </div>
  <div className="w-[230px]">  {/* "Par level", value 2, suffix "boxes" */} ... </div>
</div>
<p data-node-id="10:131" className="mt-[8px] text-[12px] leading-[18px] text-[#8c8c8c]">Par level is the expected quantity per location, in boxes.</p>
```

## Node 10:140 Conversion hint (Box with units)

```tsx
<div data-node-id="10:140" className="mt-[16px] bg-white border border-[#d9d9d9] rounded-[6px] px-[12px] py-[8px] flex gap-[8px]">
  <img src={imgInfo} data-node-id="10:141" className="size-[16px]" />  {/* icon "info-circle", colour #1d6f87 */}
  <div>
    <p data-node-id="10:142" className="text-[13px] font-semibold leading-[18px] text-[#262626]">1 Box = 48 Each.</p>
    <p data-node-id="10:143" className="text-[12px] leading-[18px] text-[#595959]">Staff count full boxes + loose units. Reports total in Each.</p>
  </div>
</div>
```

## Node 10:240 Conversion hint (Box without units, frame 10:200)

```tsx
<div data-node-id="10:240" className="mt-[16px] bg-white border border-[#d9d9d9] rounded-[6px] px-[12px] py-[8px] flex gap-[8px]">
  <img src={imgInfo} className="size-[16px]" />  {/* icon "info-circle", colour #1d6f87 */}
  <p className="text-[12px] leading-[18px] text-[#595959]">Add units per box to see how counts convert.</p>
</div>
```

## Node 10:230 Units per box, error state (frame 10:200)

```tsx
<div data-node-id="10:230" className="flex h-[36px]">
  <div className="flex-1 border border-[#c62828] border-r-0 rounded-l-[6px]" />
  <div className="w-[64px] border border-[#c62828] rounded-r-[6px] bg-[#fafafa] text-[#595959]">each</div>
</div>
<p data-node-id="10:231" className="mt-[4px] text-[12px] leading-[18px] text-[#c62828]">Enter how many units are in one box (2 or more).</p>
```

## Variables used

`primary/teal-700 #1d6f87`, `primary/teal-500 #33b8a9`, `surface/teal-50 #f2f9f8`, `success/green-700 #1f8a70`, `error/red-700 #c62828`, `text/primary #262626`, `text/secondary #595959`, `text/tertiary #8c8c8c`, `border/default #d9d9d9`, `radius/md 6`.
