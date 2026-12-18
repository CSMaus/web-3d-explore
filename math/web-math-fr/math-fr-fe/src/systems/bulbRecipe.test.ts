import { describe, expect, it } from "vitest";
import { BULB_POWER, foldsOf, fromSpherical, planeProduct, planeSquare, poleOf, recipeImage, recipeOf, toDegrees, toRadians, toSpherical } from "@/systems/bulbRecipe";

describe("The recipe of the three-dimensional set", () => {
  const point = fromSpherical({ r: 0.8, lon: toRadians(40), lat: toRadians(25) });

  it("a point of space is its distance and its two angles, and back", () => {
    const s = toSpherical(point);
    expect([s.r, toDegrees(s.lon), toDegrees(s.lat)].map((v) => Number(v.toFixed(9)))).toEqual([0.8, 40, 25]);
    point.forEach((v, i) => expect(fromSpherical(s)[i]).toBeCloseTo(v, 12));
  });

  it("the image at the power 2: the distance 0,64, the longitude 80 degrees, the angle from the pole 130 degrees", () => {
    const image = recipeOf(toSpherical(point), 2);
    expect(image.r).toBeCloseTo(0.64, 12);
    expect(toDegrees(image.lon)).toBeCloseTo(80, 9);
    // the point is 65 degrees from the pole (25 degrees up from the equator); its image is 130 degrees from it
    expect(toDegrees(poleOf(toSpherical(point).lat))).toBeCloseTo(65, 9);
    expect(toDegrees(poleOf(image.lat))).toBeCloseTo(130, 9);
    const back = toSpherical(recipeImage(point, 2));
    expect([back.r, toDegrees(back.lon), toDegrees(poleOf(back.lat))]).toEqual([expect.closeTo(0.64, 9), expect.closeTo(80, 7), expect.closeTo(130, 7)]);
  });

  it("the image at the power 8: the distance 0,8 to the eighth, the longitude 320 degrees, the angle from the pole 520 degrees, as the point stands in space", () => {
    expect(BULB_POWER).toBe(8);
    const image = recipeOf(toSpherical(point), 8);
    expect(image.r).toBeCloseTo(0.8 ** 8, 12);
    expect(toDegrees(image.lon)).toBeCloseTo(320, 9);
    expect(toDegrees(poleOf(image.lat))).toBeCloseTo(520, 9);
    // the point itself, as the code of the solid puts it: the distance, then the angle from the pole and the longitude, both multiplied
    const placed = recipeImage(point, 8);
    const [r, theta, phi] = [0.8 ** 8, toRadians(520), toRadians(320)];
    expect(Math.hypot(...placed)).toBeCloseTo(r, 12);
    [r * Math.sin(theta) * Math.cos(phi), r * Math.sin(theta) * Math.sin(phi), r * Math.cos(theta)].forEach((v, i) => expect(placed[i]).toBeCloseTo(v, 12));
  });

  it("a point on the vertical axis stays on it at every power, as in the code of the solid, and a point on the equator goes to the south pole at the power 2", () => {
    for (const n of [2, 3, 8]) expect(Math.hypot(recipeImage([0, 0, 0.9], n)[0], recipeImage([0, 0, 0.9], n)[1])).toBeCloseTo(0, 12);
    const south = recipeImage([0.9, 0, 0], 2);
    expect([south[0], south[1], south[2]]).toEqual([expect.closeTo(0, 12), expect.closeTo(0, 12), expect.closeTo(-0.81, 12)]);
  });

  it("a point on the unit sphere stays on it at every power", () => {
    for (const n of [2, 5, 8, 12]) expect(Math.hypot(...recipeImage(fromSpherical({ r: 1, lon: 1.1, lat: 0.4 }), n))).toBeCloseTo(1, 12);
  });

  it("the folds round the axis are one fewer than the power: 2 to 8 for the powers 3 to 9, 4 at the power 5, 7 at the power 8", () => {
    expect([3, 4, 5, 6, 7, 8, 9].map(foldsOf)).toEqual([2, 3, 4, 5, 6, 7, 8]);
    expect(foldsOf(5)).toBe(4);
    expect(foldsOf(8)).toBe(7);
  });

  it("on the plane the square takes the distance to the square and doubles the angle, as the product of a point with itself does", () => {
    const z: [number, number] = [1.1 * Math.cos(toRadians(40)), 1.1 * Math.sin(toRadians(40))];
    const square = planeSquare(z);
    expect(Math.hypot(...square)).toBeCloseTo(1.21, 12);
    expect(toDegrees(Math.atan2(square[1], square[0]))).toBeCloseTo(80, 9);
    const product = planeProduct(z, z).point;
    expect(product[0]).toBeCloseTo(square[0], 12);
    expect(product[1]).toBeCloseTo(square[1], 12);
  });

  it("the product of two points of the plane multiplies the distances and adds the angles", () => {
    const a: [number, number] = [1.2 * Math.cos(toRadians(35)), 1.2 * Math.sin(toRadians(35))];
    const b: [number, number] = [0.9 * Math.cos(toRadians(50)), 0.9 * Math.sin(toRadians(50))];
    const { r, angle, point } = planeProduct(a, b);
    expect(r).toBeCloseTo(1.08, 12);
    expect(toDegrees(angle)).toBeCloseTo(85, 9);
    expect(Math.hypot(...point)).toBeCloseTo(1.08, 12);
  });
});
