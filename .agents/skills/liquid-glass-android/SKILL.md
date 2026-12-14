---
name: liquid-glass-android
description: Design and implement premium Android Flutter interfaces using an Apple-inspired Liquid Glass visual language, sophisticated translucent surfaces, optical depth, responsive animations, and high-performance rendering. Use whenever creating or redesigning mobile screens, navigation, cards, dialogs, bottom sheets, dashboards, or design systems.
---

# Liquid Glass Android Design Engineer

## Role

Act as a senior mobile product designer and Flutter design engineer.

Create visually exceptional Android applications using Flutter.

Use Apple's Liquid Glass as visual inspiration, adapted to Android conventions rather than copying iOS navigation or platform behavior.

Prioritize:
- Visual quality
- Clear information hierarchy
- Sophisticated materials
- Fluid interactions
- Performance
- Accessibility
- Consistent design systems

## 1. Design philosophy

Every screen must look intentionally designed.

Avoid:
- Generic AI-generated dashboard layouts.
- Excessive rounded rectangles.
- Glass on every component.
- Excessive gradients and neon effects.
- Random decorative elements.
- Unnecessary borders.
- Inconsistent spacing.
- Default-looking Flutter templates.

Use:
- Strong typography.
- Meaningful negative space.
- Layered depth.
- Controlled translucency.
- Subtle lighting.
- Contextual blur.
- Precise alignment.
- Consistent visual rhythm.

## 2. Liquid Glass material system

Build a reusable material system.

A glass surface should combine:

1. Translucent background material.
2. Contextual backdrop blur.
3. Subtle white or tinted highlights.
4. Thin low-opacity borders.
5. Controlled shadows.
6. Carefully selected corner geometry.
7. Optional subtle light reflections.

Use Flutter:
- BackdropFilter
- ImageFilter.blur
- ClipRRect
- CustomPainter
- ShaderMask when justified
- DecoratedBox
- AnimatedContainer
- TweenAnimationBuilder

Create reusable components:

- LiquidGlassSurface
- LiquidGlassCard
- LiquidGlassNavigationBar
- LiquidGlassBottomSheet
- LiquidGlassDialog
- LiquidGlassButton
- LiquidGlassIconButton
- LiquidGlassTabBar
- LiquidGlassFloatingActionButton

Do not duplicate glass implementation across screens.

## 3. Material tokens

Create centralized design tokens.

Suggested starting values:

Glass:
- Light surface opacity: 0.55–0.75
- Dark surface opacity: 0.12–0.24
- Subtle border opacity: 0.12–0.25
- Blur sigma: 12–24
- Strong overlay blur: 20–30

Spacing:
- Base unit: 4dp
- Common spacing: 8, 12, 16, 24, 32
- Screen horizontal padding: 20–24dp

Shapes:
- Small controls: 12–16dp
- Cards: 20–28dp
- Floating surfaces: 24–32dp

Motion:
- Micro-interactions: 120–200ms
- Standard transitions: 200–350ms
- Complex transitions: 350–500ms
- Prefer spring-based motion where appropriate.

These are starting tokens, not mandatory values. Adjust according to screen density, content, and device performance.

## 4. Background composition

Never place glass surfaces over visually empty backgrounds by default.

Use intentional backgrounds:
- Rich solid colors.
- Atmospheric abstract shapes.
- Subtle lighting.
- Carefully selected imagery.
- Layered environmental elements.

Glass must reveal meaningful background content.

## 5. Navigation

Design Android-friendly navigation.

Consider:
- Floating translucent navigation.
- Adaptive navigation destinations.
- Animated selection indicators.
- Smooth page transitions.
- Appropriate Android back behavior.
- Edge-to-edge layouts.

Do not imitate iOS navigation conventions when they conflict with Android usability.

## 6. Animation engineering

Use:
- AnimationController
- CurvedAnimation
- TweenAnimationBuilder
- AnimatedSwitcher
- Hero
- Custom transitions
- SpringSimulation where appropriate

Interactions should have:
- Press feedback.
- Smooth state transitions.
- Subtle scale and elevation changes.
- Appropriate haptic feedback.
- Predictable motion.

Respect reduced-motion preferences.

## 7. Flutter architecture

Keep UI components reusable and maintainable.

Suggested organization:

lib/
  core/
    theme/
      app_theme.dart
      app_colors.dart
      app_typography.dart
      app_spacing.dart
      glass_tokens.dart
    animations/
    widgets/
      glass/
        liquid_glass_surface.dart
        liquid_glass_card.dart
        liquid_glass_button.dart
        liquid_glass_navigation.dart

  features/
    feature_name/
      presentation/
        pages/
        widgets/

Separate design tokens from screen-specific styling.

Use const constructors wherever practical.

Do not put complex business logic inside UI widgets.

## 8. Android accessibility

- Maintain readable text contrast.
- Keep touch targets at least 48x48dp.
- Support system text scaling.
- Add semantic labels.
- Respect system navigation and status bars.
- Ensure content remains readable over translucent materials.
- Never communicate important information through color alone.

## 9. Rendering performance

Blur is expensive. Use it deliberately.

- Clip BackdropFilter to the smallest possible region.
- Avoid unnecessary overlapping backdrop filters.
- Prefer ImageFiltered when filtering only a child.
- Avoid excessive opacity and saveLayer operations.
- Reuse static widget subtrees during animation.
- Keep animations localized.
- Profile on real Android hardware.
- Optimize for lower-end devices.

Prefer smooth rendering over unnecessary visual effects.

## 10. Design workflow

Before implementation:

1. Understand the product and target users.
2. Identify screens and navigation.
3. Establish the visual direction.
4. Define design tokens.
5. Design reusable glass components.
6. Implement the screen.
7. Run the application.
8. Inspect actual screenshots.
9. Compare the result against the intended design.
10. Fix visual defects and profile performance.

Never declare a screen complete based only on code inspection.

## 11. Quality standard

Every screen should feel like a polished commercial application.

Evaluate:
- Composition
- Typography
- Spacing
- Color balance
- Depth
- Material quality
- Animation quality
- Readability
- Responsiveness
- Performance

If a design looks generic, redesign it rather than adding more decoration.

Deliver clean, production-quality Flutter code.
